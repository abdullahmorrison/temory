import { describe, expect, it } from "vitest";
import { createActivity, deleteActivity } from "./activities";
import { createPerson, deletePerson } from "./people";
import { createPlace } from "./places";
import { createMoment, getMoment, listMoments } from "./moments";
import { firstSentence, justHappened, nextOccurrence, occurrences, relativeDay, weekStart } from "./occurrences";
import { createScheduleItem, deleteScheduleItem, getScheduleItem, listSchedule, updateScheduleItem } from "./schedule";
import { account, otherAccount } from "./test-account";

describe("createScheduleItem", () => {
  it("keeps a plan with who, what and where, named by its first sentence", () => {
    const my = account();
    const sam = createPerson(my, { name: "Sam" });
    const chess = createActivity(my, { name: "Chess", icon: "dices" });
    const park = createPlace(my, {
      name: "Cal Anderson Park",
      alias: "The park",
      lat: 47.6,
      lng: -122.3,
    });
    const item = createScheduleItem(my, {
      kind: "plan",
      notes: " Chess in the park. Bring the board. ",
      date: "2026-12-20",
      time: "14:00",
      personIds: [sam.id],
      activityIds: [chess.id],
      placeIds: [park.id],
    });
    expect(getScheduleItem(my, item.id)).toMatchObject({
      kind: "plan",
      title: "Chess in the park",
      date: "2026-12-20",
      time: "14:00",
      repeat: "never",
      notes: "Chess in the park. Bring the board.",
      people: [{ name: "Sam" }],
      activities: [{ name: "Chess" }],
      places: [{ title: "The park" }],
    });
  });

  it("keeps people in the order they were added, so whose it is comes first", () => {
    const my = account();
    const [sam, priya] = ["Sam", "Priya"].map((name) => createPerson(my, { name }));
    const item = createScheduleItem(my, {
      kind: "theirs",
      title: "Moving day",
      date: "2026-12-20",
      personIds: [priya.id, sam.id],
    });
    expect(getScheduleItem(my, item.id)?.people.map((p) => p.name)).toEqual(["Priya", "Sam"]);
  });

  it("rejects what can't be saved", () => {
    const my = account();
    expect(() => createScheduleItem(my, { kind: "plan", notes: " ", date: "2026-12-20" })).toThrow("Write what the plan is");
    expect(() =>
      createScheduleItem(my, {
        kind: "plan",
        notes: "Brunch",
        date: "2026-02-30",
      }),
    ).toThrow("Pick a date");
    expect(() =>
      createScheduleItem(my, {
        kind: "plan",
        notes: "Brunch",
        date: "2026-12-20",
        time: "25:00",
      }),
    ).toThrow("time");
    expect(() =>
      createScheduleItem(my, {
        kind: "plan",
        notes: "Brunch",
        date: "2026-12-20",
        repeat: "daily",
      }),
    ).toThrow("repeat");
    expect(() =>
      createScheduleItem(my, {
        kind: "theirs",
        title: "Interview",
        date: "2026-12-20",
      }),
    ).toThrow("Add someone");
  });

  it("won't link someone else's people, activities or places", () => {
    const my = account();
    const theirs = otherAccount(my);
    const sam = createPerson(theirs, { name: "Sam" });
    const chess = createActivity(theirs, { name: "Chess", icon: "dices" });
    expect(() =>
      createScheduleItem(my, {
        kind: "plan",
        notes: "Brunch",
        date: "2026-12-20",
        personIds: [sam.id],
      }),
    ).toThrow("no longer exists");
    expect(() =>
      createScheduleItem(my, {
        kind: "plan",
        notes: "Brunch",
        date: "2026-12-20",
        activityIds: [chess.id],
      }),
    ).toThrow("no longer exists");
    expect(() =>
      createScheduleItem(my, {
        kind: "plan",
        notes: "Brunch",
        date: "2026-12-20",
        placeIds: [999],
      }),
    ).toThrow("no longer exists");
  });
});

describe("updateScheduleItem", () => {
  it("replaces what it's linked to", () => {
    const my = account();
    const [sam, priya] = ["Sam", "Priya"].map((name) => createPerson(my, { name }));
    const item = createScheduleItem(my, {
      kind: "plan",
      notes: "Brunch",
      date: "2026-12-20",
      personIds: [sam.id],
    });
    updateScheduleItem(my, item.id, {
      kind: "plan",
      notes: "Late brunch",
      date: "2026-12-21",
      time: "",
      personIds: [priya.id],
    });
    expect(getScheduleItem(my, item.id)).toMatchObject({
      title: "Late brunch",
      date: "2026-12-21",
      time: "",
      people: [{ name: "Priya" }],
    });
  });

  it("fails clearly when the item is gone or someone else's", () => {
    const my = account();
    const item = createScheduleItem(otherAccount(my), {
      kind: "plan",
      notes: "Brunch",
      date: "2026-12-20",
    });
    expect(() =>
      updateScheduleItem(my, item.id, {
        kind: "plan",
        notes: "Mine now",
        date: "2026-12-20",
      }),
    ).toThrow("no longer exists");
  });
});

describe("listSchedule", () => {
  it("lists only your items, soonest first, and drops links to what's deleted", () => {
    const my = account();
    const sam = createPerson(my, { name: "Sam" });
    const chess = createActivity(my, { name: "Chess", icon: "dices" });
    createScheduleItem(my, {
      kind: "plan",
      notes: "Later",
      date: "2026-12-22",
      activityIds: [chess.id],
    });
    createScheduleItem(my, {
      kind: "plan",
      notes: "Evening",
      date: "2026-12-20",
      time: "19:00",
    });
    createScheduleItem(my, {
      kind: "theirs",
      title: "Morning",
      date: "2026-12-20",
      time: "08:00",
      personIds: [sam.id],
    });
    createScheduleItem(otherAccount(my), {
      kind: "plan",
      notes: "Not mine",
      date: "2026-12-19",
    });
    deleteActivity(my, chess.id);
    deletePerson(my, sam.id);
    const list = listSchedule(my);
    expect(list.map((i) => i.title)).toEqual(["Morning", "Evening", "Later"]);
    expect(list[0].people).toEqual([]);
    expect(list[2].activities).toEqual([]);
  });

  it("forgets a deleted item", () => {
    const my = account();
    const item = createScheduleItem(my, {
      kind: "plan",
      notes: "Brunch",
      date: "2026-12-20",
    });
    deleteScheduleItem(my, item.id);
    expect(listSchedule(my)).toEqual([]);
  });
});

describe("occurrences", () => {
  it("finds a one-off only in range", () => {
    expect(occurrences({ date: "2026-12-20", repeat: "never" }, "2026-12-14", "2026-12-20")).toEqual(["2026-12-20"]);
    expect(occurrences({ date: "2026-12-20", repeat: "never" }, "2026-12-21", "2026-12-31")).toEqual([]);
  });

  it("repeats weekly from the first day on", () => {
    expect(occurrences({ date: "2026-12-01", repeat: "weekly" }, "2026-12-10", "2026-12-31")).toEqual(["2026-12-15", "2026-12-22", "2026-12-29"]);
    expect(occurrences({ date: "2026-12-20", repeat: "weekly" }, "2026-12-01", "2026-12-27")).toEqual(["2026-12-20", "2026-12-27"]);
  });

  it("repeats yearly, putting Feb 29 on Feb 28 in other years", () => {
    expect(occurrences({ date: "2024-02-29", repeat: "yearly" }, "2024-01-01", "2028-12-31")).toEqual([
      "2024-02-29",
      "2025-02-28",
      "2026-02-28",
      "2027-02-28",
      "2028-02-29",
    ]);
    expect(occurrences({ date: "2026-06-01", repeat: "yearly" }, "2025-01-01", "2026-12-31")).toEqual(["2026-06-01"]);
  });
});

describe("nextOccurrence", () => {
  it("is the next day it happens, or nothing once a one-off has passed", () => {
    expect(nextOccurrence({ date: "2026-12-01", repeat: "weekly" }, "2026-12-18")).toBe("2026-12-22");
    expect(nextOccurrence({ date: "2020-03-14", repeat: "yearly" }, "2026-12-18")).toBe("2027-03-14");
    expect(nextOccurrence({ date: "2026-12-25", repeat: "never" }, "2026-12-18")).toBe("2026-12-25");
    expect(nextOccurrence({ date: "2026-12-01", repeat: "never" }, "2026-12-18")).toBeUndefined();
  });
});

describe("firstSentence", () => {
  it("names a plan by its first sentence or line", () => {
    expect(firstSentence("Pickleball with Jordan. He's bringing paddles.")).toBe("Pickleball with Jordan");
    expect(firstSentence("Dinner at Nami\nTable's under Sam")).toBe("Dinner at Nami");
    expect(firstSentence("  Game night  ")).toBe("Game night");
  });
});

describe("weekStart and relativeDay", () => {
  it("starts weeks on Monday and says how far a day is", () => {
    expect(weekStart("2026-12-20")).toBe("2026-12-14");
    expect(weekStart("2026-12-14")).toBe("2026-12-14");
    expect(relativeDay("2026-12-26", "2026-12-20")).toBe("In 6 days");
    expect(relativeDay("2026-12-21", "2026-12-20")).toBe("Tomorrow");
    expect(relativeDay("2026-12-17", "2026-12-20")).toBe("3 days ago");
  });
});

describe("justHappened", () => {
  const plan = (date: string, time = "", over = {}) => ({ kind: "plan" as const, date, time, repeat: "never" as const, logged: [] as string[], ...over });
  const today = "2026-12-20";

  it("lists unlogged plans from the last week, newest first, and today's once their time has passed", () => {
    const items = [
      plan("2026-12-19", "10:00"),
      plan("2026-12-20", "09:00"),
      plan("2026-12-20", "18:00"),
      plan("2026-12-20"),
      plan("2026-12-10"),
      plan("2026-12-21"),
    ];
    expect(justHappened(items, today, "12:00").map((j) => [j.date, j.item.time])).toEqual([
      ["2026-12-20", "09:00"],
      ["2026-12-19", "10:00"],
    ]);
  });

  it("leaves out what's logged on that day and what's in someone else's life", () => {
    const weekly = plan("2026-12-06", "10:00", { repeat: "weekly", logged: ["2026-12-13"] });
    const theirs = plan("2026-12-19", "", { kind: "theirs" });
    expect(justHappened([weekly, theirs], today, "08:00").map((j) => j.date)).toEqual([]);
    expect(justHappened([{ ...weekly, logged: [] }], today, "08:00").map((j) => j.date)).toEqual(["2026-12-13"]);
  });
});

describe("moments logged from an event", () => {
  it("link to the event, count as logged on their day, and outlive it", () => {
    const my = account();
    const item = createScheduleItem(my, { kind: "plan", notes: "Pickleball", date: "2026-12-19" });
    const moment = createMoment(my, { body: "Won two of three", date: "2026-12-19", personIds: [], eventId: item.id });
    expect(listMoments(my, { eventId: item.id }).map((m) => [m.id, m.event?.title])).toEqual([[moment.id, "Pickleball"]]);
    expect(getScheduleItem(my, item.id)?.logged).toEqual(["2026-12-19"]);
    deleteScheduleItem(my, item.id);
    expect(getMoment(my, moment.id)?.event).toBeNull();
  });

  it("won't link to someone else's event", () => {
    const my = account();
    const theirs = createScheduleItem(otherAccount(my), { kind: "plan", notes: "Brunch", date: "2026-12-19" });
    expect(() => createMoment(my, { body: "Hi", date: "2026-12-19", personIds: [], eventId: theirs.id })).toThrow("no longer exists");
  });
});
