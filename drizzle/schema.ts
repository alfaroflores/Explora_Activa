import {
  boolean,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

/** Identidad de usuario entregada por Manus OAuth. */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export type RoutePoint = { lat: number; lng: number };

/** Preferencias del avatar y progresión de un usuario. */
export const exploraProfiles = mysqlTable(
  "explora_profiles",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull().references(() => users.id),
    displayName: varchar("displayName", { length: 120 }).notNull(),
    avatarKey: varchar("avatarKey", { length: 32 }).notNull(),
    onboardingComplete: boolean("onboardingComplete").default(true).notNull(),
    totalPoints: int("totalPoints").default(0).notNull(),
    totalActivities: int("totalActivities").default(0).notNull(),
    streakDays: int("streakDays").default(0).notNull(),
    lastActivityDate: varchar("lastActivityDate", { length: 10 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [uniqueIndex("explora_profiles_user_idx").on(table.userId)],
);

/** Historial privado; las rutas solo se leen/escriben a través de procedimientos protegidos. */
export const exploraActivities = mysqlTable(
  "explora_activities",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull().references(() => users.id),
    activityType: mysqlEnum("activityType", ["mission", "walking", "running"]).notNull(),
    title: varchar("title", { length: 160 }).notNull(),
    durationSeconds: int("durationSeconds").default(0).notNull(),
    distanceMeters: int("distanceMeters").default(0).notNull(),
    routeData: json("routeData").$type<RoutePoint[]>().notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (table) => [index("explora_activities_user_created_idx").on(table.userId, table.createdAt)],
);

export type ExploraProfile = typeof exploraProfiles.$inferSelect;
export type ExploraActivity = typeof exploraActivities.$inferSelect;
