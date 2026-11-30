import { and, desc, eq } from "drizzle-orm";
import { exploraActivities, exploraProfiles, RoutePoint } from "../../drizzle/schema";
import { getDb } from "../db";

export type ActivityKind = "mission" | "walking" | "running";

export type ProfileInput = {
  displayName: string;
  avatarKey: string;
};

export type ActivityInput = {
  activityType: ActivityKind;
  title: string;
  durationSeconds: number;
  route: RoutePoint[];
};

function requireDb() {
  return getDb().then((db) => {
    if (!db) throw new Error("La base de datos no está disponible.");
    return db;
  });
}

export async function findProfile(userId: number) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(exploraProfiles)
    .where(eq(exploraProfiles.userId, userId))
    .limit(1);
  return rows[0] ?? null;
}

export async function saveProfile(userId: number, input: ProfileInput) {
  const db = await requireDb();
  await db
    .insert(exploraProfiles)
    .values({
      userId,
      displayName: input.displayName.trim(),
      avatarKey: input.avatarKey,
      onboardingComplete: true,
    })
    .onDuplicateKeyUpdate({
      set: {
        displayName: input.displayName.trim(),
        avatarKey: input.avatarKey,
        onboardingComplete: true,
        updatedAt: new Date(),
      },
    });
  return findProfile(userId);
}

function distanceMeters(points: RoutePoint[]) {
  if (points.length < 2) return 0;
  const radians = (value: number) => (value * Math.PI) / 180;
  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    const latitudeDelta = radians(current.lat - previous.lat);
    const longitudeDelta = radians(current.lng - previous.lng);
    const a =
      Math.sin(latitudeDelta / 2) ** 2 +
      Math.cos(radians(previous.lat)) *
        Math.cos(radians(current.lat)) *
        Math.sin(longitudeDelta / 2) ** 2;
    total += 6_371_000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
  return Math.round(total);
}

function dateDifferenceDays(older: string, newer: string) {
  const olderTime = Date.parse(`${older}T00:00:00.000Z`);
  const newerTime = Date.parse(`${newer}T00:00:00.000Z`);
  return Math.round((newerTime - olderTime) / 86_400_000);
}

export async function completeActivity(userId: number, input: ActivityInput) {
  const db = await requireDb();
  const profile = await findProfile(userId);
  if (!profile) throw new Error("Primero configura tu perfil de ExploraActiva.");

  const distance = distanceMeters(input.route);
  if (input.activityType !== "mission" && input.route.length < 2) {
    throw new Error("Registra al menos dos puntos GPS para guardar una ruta.");
  }
  if (input.activityType !== "mission" && input.durationSeconds < 60 && distance < 100) {
    throw new Error("Completa al menos un minuto o recorre 100 metros para guardar esta ruta como actividad.");
  }
  if (input.activityType === "mission" && input.durationSeconds < 1) {
    throw new Error("Completa la misión antes de guardarla como actividad.");
  }

  const today = new Date().toISOString().slice(0, 10);
  const points = input.activityType === "mission" ? 20 : 15;
  const [priorBalance] = input.title.trim() === "Equilibrio explorador"
    ? await db
        .select({ id: exploraActivities.id })
        .from(exploraActivities)
        .where(and(
          eq(exploraActivities.userId, userId),
          eq(exploraActivities.activityType, "mission"),
          eq(exploraActivities.title, "Equilibrio explorador"),
        ))
        .limit(1)
    : [];
  const [priorEventMission] = input.title.trim() === "10 flexiones con cámara"
    ? await db
        .select({ id: exploraActivities.id })
        .from(exploraActivities)
        .where(and(
          eq(exploraActivities.userId, userId),
          eq(exploraActivities.activityType, "mission"),
          eq(exploraActivities.title, "10 flexiones con cámara"),
        ))
        .limit(1)
    : [];
  const totalActivities = profile.totalActivities + 1;
  let streakDays = profile.streakDays;
  if (profile.lastActivityDate !== today) {
    streakDays =
      profile.lastActivityDate && dateDifferenceDays(profile.lastActivityDate, today) === 1
        ? profile.streakDays + 1
        : 1;
  }

  await db.insert(exploraActivities).values({
    userId,
    activityType: input.activityType,
    title: input.title.trim(),
    durationSeconds: input.durationSeconds,
    distanceMeters: distance,
    routeData: input.route,
  });

  await db
    .update(exploraProfiles)
    .set({
      totalPoints: profile.totalPoints + points,
      totalActivities,
      streakDays,
      lastActivityDate: today,
      updatedAt: new Date(),
    })
    .where(eq(exploraProfiles.userId, userId));

  const earnedBadges: string[] = [];
  if (totalActivities === 1) earnedBadges.push("primer-paso");
  if (totalActivities === 5) earnedBadges.push("constancia");
  if (input.activityType === "running" && distance >= 500) earnedBadges.push("ruta-activa");
  if (streakDays >= 3 && profile.streakDays < 3) earnedBadges.push("racha-3");
  if (input.title.trim() === "Equilibrio explorador" && !priorBalance) earnedBadges.push("equilibrio-explorador");
  if (input.title.trim() === "10 flexiones con cámara" && !priorEventMission) earnedBadges.push("evento-10-flexiones-camara");

  return {
    ok: true as const,
    points,
    distanceMeters: distance,
    streakDays,
    earnedBadges,
  };
}

export async function listActivities(userId: number) {
  const db = await requireDb();
  return db
    .select()
    .from(exploraActivities)
    .where(eq(exploraActivities.userId, userId))
    .orderBy(desc(exploraActivities.createdAt))
    .limit(40);
}
