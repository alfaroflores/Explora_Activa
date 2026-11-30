import { describe, expect, it } from "vitest";
import { getDailyMusicTrackIndex, getLocalDayKey, missions, specialEventMissions } from "../../client/src/features/missions";

describe("catálogo de misiones de movimiento", () => {
  it("asocia una meta de 5 segundos al reto de equilibrio", () => {
    const balance = missions.find((mission) => mission.id === "equilibrio-explorador");
    expect(balance).toMatchObject({ camera: "balance", targetSeconds: 5, duration: "5 segundos" });
    expect(balance?.description).toContain("cronómetro se pausa");
  });

  it("mantiene la misma cantidad de sentadillas en la ficha y el contador", () => {
    const squats = missions.find((mission) => mission.id === "sentadillas-suaves");
    expect(squats).toMatchObject({ camera: "squats", targetCount: 5, duration: "Hasta 2 min" });
    expect(squats?.description).toContain("5 sentadillas");
  });

  it("ofrece flexiones y saltos con objetivos explícitos", () => {
    const pushups = missions.find((mission) => mission.id === "flexiones-exploradoras");
    const jumps = missions.find((mission) => mission.id === "saltos-estrella");
    expect(pushups).toMatchObject({ camera: "pushups", targetCount: 5, duration: "Hasta 3 min" });
    expect(pushups?.description).toContain("5 flexiones");
    expect(jumps).toMatchObject({ camera: "jumps", targetCount: 8, duration: "Hasta 1 min" });
    expect(jumps?.description).toContain("8 saltos");
  });

  it("trata el baile con música como misión temporizada, no como reproductor general", () => {
    const dance = missions.find((mission) => mission.id === "baile-libre-musical");
    expect(dance).toMatchObject({ music: true, targetSeconds: 120, duration: "2 min" });
  });

  it("define la misión especial del evento con 10 flexiones y cámara", () => {
    expect(specialEventMissions[0]).toMatchObject({ eventCode: "flexiones-camara", camera: "pushups", targetCount: 10, specialEvent: true });
  });

  it("elige una pista estable por día y cambia al siguiente día", () => {
    const firstDay = new Date(2026, 0, 1);
    const secondDay = new Date(2026, 0, 2);
    expect(getLocalDayKey(firstDay)).not.toBe(getLocalDayKey(secondDay));
    expect(getDailyMusicTrackIndex(firstDay, 2)).not.toBe(getDailyMusicTrackIndex(secondDay, 2));
  });
});
