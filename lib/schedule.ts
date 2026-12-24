import { and, asc, eq, inArray } from "drizzle-orm";
import { activities, entries, people, places, relationshipTypes, scheduleActivities, scheduleItems, schedulePeople, schedulePlaces } from "@/db/schema";
import type { Db, UserDb } from "@/lib/db";
import { isDate, isTime } from "@/lib/dates";
import { personEmoji, withType } from "@/lib/people";
import { placeTitle } from "@/lib/places";
import { firstSentence, REPEATS, SCHEDULE_KINDS, type Repeat, type ScheduleKind } from "@/lib/occurrences";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export type ScheduleInput = {
  kind: string;
  /** Something in someone's life only; a plan is named by the first sentence of its notes. */
  title?: string;
  date: string;
  time?: string;
  repeat?: string;
  notes?: string;
  /** For a plan, who it's with; for something in someone's life, whose it is first, then anyone else. */
  personIds?: number[];
  activityIds?: number[];
  placeIds?: number[];
};

const unique = (ids: number[] = []) => [...new Set(ids)];

/** Checks every id belongs to you; throws `message` when one doesn't. */
function check(db: Db, table: typeof people | typeof activities | typeof places, userId: number, ids: number[], message: string) {
  if (!ids.length) return;
  const found = db
    .select({ id: table.id })
    .from(table)
    .where(and(eq(table.userId, userId), inArray(table.id, ids)))
    .all();
  if (found.length !== ids.length) throw new Error(message);
}

/** Trims and checks the input; throws a message fit to show the user. */
function clean({ db, userId }: UserDb, input: ScheduleInput) {
  if (!SCHEDULE_KINDS.includes(input.kind as ScheduleKind)) throw new Error("Unknown kind of item.");
  const kind = input.kind as ScheduleKind;
  // A plan is written like a journal entry, and its first sentence names it; something in someone's life has a title and notes.
  const notes = (input.notes ?? "").trim();
  const title = kind === "plan" ? firstSentence(notes) : (input.title ?? "").trim();
  if (!title) throw new Error(kind === "plan" ? "Write what the plan is." : "Say what's happening.");
  if (!isDate(input.date)) throw new Error("Pick a date.");
  const time = input.time?.trim() || null;
  if (time && !isTime(time)) throw new Error("That time isn't valid.");
  const repeat = (input.repeat || "never") as Repeat;
  if (!REPEATS.includes(repeat)) throw new Error("Unknown repeat.");
  const personIds = unique(input.personIds);
  if (kind === "theirs" && !personIds.length) throw new Error("Whose life is it in? Add someone.");
  const activityIds = unique(input.activityIds);
  const placeIds = unique(input.placeIds);
  check(db, people, userId, personIds, "Someone you added no longer exists.");
  check(db, activities, userId, activityIds, "An activity you added no longer exists.");
  check(db, places, userId, placeIds, "A place you added no longer exists.");
  return {
    values: {
      kind,
      title,
      date: input.date,
      time,
      repeat,
      notes,
    },
    personIds,
    activityIds,
    placeIds,
  };
}

function setLinks(tx: Tx, itemId: number, { personIds, activityIds, placeIds }: { personIds: number[]; activityIds: number[]; placeIds: number[] }) {
  tx.delete(schedulePeople).where(eq(schedulePeople.itemId, itemId)).run();
  tx.delete(scheduleActivities).where(eq(scheduleActivities.itemId, itemId)).run();
  tx.delete(schedulePlaces).where(eq(schedulePlaces.itemId, itemId)).run();
  if (personIds.length)
    tx.insert(schedulePeople)
      .values(personIds.map((personId, position) => ({ itemId, personId, position })))
      .run();
  if (activityIds.length)
    tx.insert(scheduleActivities)
      .values(activityIds.map((activityId) => ({ itemId, activityId })))
      .run();
  if (placeIds.length)
    tx.insert(schedulePlaces)
      .values(placeIds.map((placeId) => ({ itemId, placeId })))
      .run();
}

/** One of your schedule items, by id. */
const yourItem = (userId: number, id: number) => and(eq(scheduleItems.id, id), eq(scheduleItems.userId, userId));

export function createScheduleItem(my: UserDb, input: ScheduleInput) {
  const { values, ...links } = clean(my, input);
  return my.db.transaction((tx) => {
    const created = tx
      .insert(scheduleItems)
      .values({ ...values, userId: my.userId })
      .returning()
      .get();
    setLinks(tx, created.id, links);
    return created;
  });
}

export function updateScheduleItem(my: UserDb, id: number, input: ScheduleInput) {
  const { values, ...links } = clean(my, input);
  return my.db.transaction((tx) => {
    const updated = tx.update(scheduleItems).set(values).where(yourItem(my.userId, id)).returning().get();
    if (!updated) throw new Error("This item no longer exists.");
    setLinks(tx, id, links);
    return updated;
  });
}

/** Removes the item. The people, activities and places stay. */
export function deleteScheduleItem({ db, userId }: UserDb, id: number) {
  db.delete(scheduleItems).where(yourItem(userId, id)).run();
}

type Grouped<T> = Map<number, T[]>;
function group<T extends { itemId: number }>(rows: T[]): Grouped<Omit<T, "itemId">> {
  const by = new Map<number, Omit<T, "itemId">[]>();
  for (const { itemId, ...rest } of rows) by.set(itemId, [...(by.get(itemId) ?? []), rest]);
  return by;
}

/** Every item on your schedule with its people (in the order added), activities and places, soonest first. */
export function listSchedule({ db, userId }: UserDb, where?: { id?: number }) {
  const mine = eq(scheduleItems.userId, userId);
  const filter = where?.id === undefined ? mine : and(mine, eq(scheduleItems.id, where.id));
  const items = db
    .select({
      id: scheduleItems.id,
      kind: scheduleItems.kind,
      title: scheduleItems.title,
      date: scheduleItems.date,
      time: scheduleItems.time,
      repeat: scheduleItems.repeat,
      notes: scheduleItems.notes,
    })
    .from(scheduleItems)
    .where(filter)
    .orderBy(asc(scheduleItems.date), asc(scheduleItems.time), asc(scheduleItems.id))
    .all();
  if (!items.length) return [];
  const ids = items.map((i) => i.id);
  const peopleBy = group(
    db
      .select({
        itemId: schedulePeople.itemId,
        id: people.id,
        name: people.name,
        color: people.color,
        emoji: personEmoji,
        closeness: people.closeness,
      })
      .from(schedulePeople)
      .innerJoin(people, eq(people.id, schedulePeople.personId))
      .leftJoin(relationshipTypes, withType)
      .where(inArray(schedulePeople.itemId, ids))
      .orderBy(asc(schedulePeople.position))
      .all(),
  );
  const activitiesBy = group(
    db
      .select({
        itemId: scheduleActivities.itemId,
        id: activities.id,
        name: activities.name,
        icon: activities.icon,
      })
      .from(scheduleActivities)
      .innerJoin(activities, eq(activities.id, scheduleActivities.activityId))
      .where(inArray(scheduleActivities.itemId, ids))
      .orderBy(asc(activities.name))
      .all(),
  );
  const placesBy = group(
    db
      .select({
        itemId: schedulePlaces.itemId,
        id: places.id,
        name: places.name,
        alias: places.alias,
      })
      .from(schedulePlaces)
      .innerJoin(places, eq(places.id, schedulePlaces.placeId))
      .where(inArray(schedulePlaces.itemId, ids))
      .all(),
  );
  // The days each event was logged as a moment, so Just happened can leave those out.
  const logged = new Map<number, string[]>();
  for (const e of db.select({ eventId: entries.eventId, date: entries.date }).from(entries).where(inArray(entries.eventId, ids)).all())
    if (e.eventId) logged.set(e.eventId, [...(logged.get(e.eventId) ?? []), e.date]);
  return items.map((item) => ({
    ...item,
    time: item.time ?? "",
    people: peopleBy.get(item.id) ?? [],
    activities: activitiesBy.get(item.id) ?? [],
    places: (placesBy.get(item.id) ?? []).map((p) => ({
      id: p.id,
      title: placeTitle(p),
    })),
    logged: logged.get(item.id) ?? [],
  }));
}

export type ScheduleItem = ReturnType<typeof listSchedule>[number];

export function getScheduleItem(my: UserDb, id: number) {
  return listSchedule(my, { id })[0];
}
