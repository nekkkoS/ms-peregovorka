import { sqliteTable, integer, text, index } from "drizzle-orm/sqlite-core";

export const players = sqliteTable("players", {
  id: text().primaryKey(),
  secret: text().notNull(),
  name: text().notNull(),
  avatar: integer().notNull(),
  x: integer().notNull(),
  z: integer().notNull(),
  yaw: integer().notNull(),
  seat: integer().notNull(),
  mic: integer().notNull(),
  seen: integer().notNull(),
  roast: integer().notNull().default(0),
});

export const strokes = sqliteTable("strokes", {
  id: integer().primaryKey({autoIncrement:true}),
  token: text().notNull().unique(),
  path: text().notNull(),
  created: integer().notNull(),
});

export const events = sqliteTable("events", {
  id: integer().primaryKey({autoIncrement:true}),
  sender: text().notNull(),
  target: text(),
  name: text().notNull(),
  payload: text().notNull(),
  created: integer().notNull(),
}, t => [index("event_target").on(t.target, t.id), index("event_age").on(t.created)]);
