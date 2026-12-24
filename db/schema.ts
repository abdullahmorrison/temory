import { sql } from "drizzle-orm";
import { type AnySQLiteColumn, index, integer, primaryKey, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

const createdAt = () => text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`);

// Everything below belongs to one account through user_id. Data from before accounts has none until the
// first account is made, which takes it (lib/auth.ts).
export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  email: text("email").notNull().unique(), // trimmed and lowercased; the login
  emailVerifiedAt: text("email_verified_at"), // empty until emails are verified
  passwordHash: text("password_hash").notNull(), // see lib/password.ts
  createdAt: createdAt(),
});

// A signed-in browser. The cookie holds a random token; only its hash is kept, so a leaked database can't sign anyone in.
export const sessions = sqliteTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: text("expires_at").notNull(), // ISO time
  createdAt: createdAt(),
});

// What someone is to you, like "Work friend". Presets come with the app; the rest are yours.
export const relationshipTypes = sqliteTable("relationship_types", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id"),
  name: text("name").notNull(),
  emoji: text("emoji").notNull(), // shown as a badge on the avatars of people of this type
  preset: integer("preset", { mode: "boolean" }).notNull().default(false),
  createdAt: createdAt(),
});

export const people = sqliteTable("people", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id"),
  name: text("name").notNull(),
  closeness: integer("closeness").notNull(), // 1 = closest; see lib/tiers.ts
  color: integer("color").notNull(), // index into lib/person-colors.ts
  typeId: integer("type_id").references(() => relationshipTypes.id, { onDelete: "set null" }),
  notes: text("notes").notNull().default(""),
  // YYYY-MM-DD on your clock when the relationship ended; empty while it's current. Closeness stays as it was.
  endedAt: text("ended_at"),
  createdAt: createdAt(),
});

export const entries = sqliteTable("entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id"),
  body: text("body").notNull(),
  date: text("date").notNull(), // YYYY-MM-DD
  time: text("time"), // HH:MM on the writer's clock; empty when unknown, as for moments logged on a later day
  // The event on your schedule this moment was logged from, if any.
  eventId: integer("event_id").references((): AnySQLiteColumn => scheduleItems.id, { onDelete: "set null" }),
  createdAt: createdAt(),
}, (t) => [index("entries_event_id").on(t.eventId)]);

// Who a moment is with. No rows means a solo moment.
export const entryPeople = sqliteTable(
  "entry_people",
  {
    entryId: integer("entry_id").notNull().references(() => entries.id, { onDelete: "cascade" }),
    personId: integer("person_id").notNull().references(() => people.id, { onDelete: "cascade" }),
    // There only because the text mentions them: deleting the mention takes them out.
    viaMention: integer("via_mention", { mode: "boolean" }).notNull().default(false),
  },
  // The primary key covers lookups by entry; the index covers a person's timeline.
  (t) => [primaryKey({ columns: [t.entryId, t.personId] }), index("entry_people_person_id").on(t.personId)],
);

export const places = sqliteTable("places", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id"),
  name: text("name").notNull(), // the place's own name from the address search, like "Cal Anderson Park"
  alias: text("alias").notNull().default(""), // what you call it, like "Sam's place"; shown instead of the name
  address: text("address").notNull().default(""),
  area: text("area").notNull().default(""), // neighbourhood or city, for a short line under the name
  lat: real("lat").notNull(),
  lng: real("lng").notNull(),
  createdAt: createdAt(),
});

export const personPlaces = sqliteTable(
  "person_places",
  {
    personId: integer("person_id").notNull().references(() => people.id, { onDelete: "cascade" }),
    placeId: integer("place_id").notNull().references(() => places.id, { onDelete: "cascade" }),
  },
  // The primary key covers lookups by person; the index covers who goes to a place.
  (t) => [primaryKey({ columns: [t.personId, t.placeId] }), index("person_places_place_id").on(t.placeId)],
);

export const activities = sqliteTable("activities", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id"),
  name: text("name").notNull(),
  icon: text("icon").notNull(), // a key of ACTIVITY_ICONS in lib/activity-icons.ts
  notes: text("notes").notNull().default(""),
  status: text("status", { enum: ["doing", "want", "past"] }).notNull().default("doing"), // where it is in your life
  createdAt: createdAt(),
});

// Who you do an activity with.
export const activityPeople = sqliteTable(
  "activity_people",
  {
    activityId: integer("activity_id").notNull().references(() => activities.id, { onDelete: "cascade" }),
    personId: integer("person_id").notNull().references(() => people.id, { onDelete: "cascade" }),
  },
  // The primary key covers lookups by activity; the index covers a person's activities.
  (t) => [primaryKey({ columns: [t.activityId, t.personId] }), index("activity_people_person_id").on(t.personId)],
);

// What a moment was spent doing.
export const entryActivities = sqliteTable(
  "entry_activities",
  {
    entryId: integer("entry_id").notNull().references(() => entries.id, { onDelete: "cascade" }),
    activityId: integer("activity_id").notNull().references(() => activities.id, { onDelete: "cascade" }),
    // There only because the text names it with /: deleting that takes it out.
    viaMention: integer("via_mention", { mode: "boolean" }).notNull().default(false),
  },
  // The primary key covers lookups by entry; the index covers an activity's moments.
  (t) => [primaryKey({ columns: [t.entryId, t.activityId] }), index("entry_activities_activity_id").on(t.activityId)],
);

// A dated thing on your schedule: something you're doing ("plan"), or something happening in someone
// else's life ("theirs"), like their job interview or anniversary.
export const scheduleItems = sqliteTable("schedule_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id"),
  kind: text("kind", { enum: ["plan", "theirs"] }).notNull(),
  title: text("title").notNull(),
  date: text("date").notNull(), // YYYY-MM-DD; for a repeating item, the first time it happens
  time: text("time"), // HH:MM on your clock; empty for all day
  repeat: text("repeat", { enum: ["never", "weekly", "yearly"] }).notNull().default("never"),
  notes: text("notes").notNull().default(""),
  createdAt: createdAt(),
});

// Who a schedule item is with, or, for one in someone's life, whose it is (the first one added) and who else.
export const schedulePeople = sqliteTable(
  "schedule_people",
  {
    itemId: integer("item_id").notNull().references(() => scheduleItems.id, { onDelete: "cascade" }),
    personId: integer("person_id").notNull().references(() => people.id, { onDelete: "cascade" }),
    position: integer("position").notNull(), // the order they were added in
  },
  (t) => [primaryKey({ columns: [t.itemId, t.personId] }), index("schedule_people_person_id").on(t.personId)],
);

// What a schedule item is spent doing.
export const scheduleActivities = sqliteTable(
  "schedule_activities",
  {
    itemId: integer("item_id").notNull().references(() => scheduleItems.id, { onDelete: "cascade" }),
    activityId: integer("activity_id").notNull().references(() => activities.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.itemId, t.activityId] }), index("schedule_activities_activity_id").on(t.activityId)],
);

// Where a schedule item happens.
export const schedulePlaces = sqliteTable(
  "schedule_places",
  {
    itemId: integer("item_id").notNull().references(() => scheduleItems.id, { onDelete: "cascade" }),
    placeId: integer("place_id").notNull().references(() => places.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.itemId, t.placeId] }), index("schedule_places_place_id").on(t.placeId)],
);
