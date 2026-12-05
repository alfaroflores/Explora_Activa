import { CheckCircle2, Dumbbell, Music, Play, Sparkles } from "lucide-react";
import type { Mission } from "./missions";

export default function MissionCards({
  missions,
  completedTitles = new Set<string>(),
  onStart,
}: {
  missions: Mission[];
  completedTitles?: Set<string>;
  onStart: (mission: Mission) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {missions.map((mission) => {
        const isCompletedToday = completedTitles.has(mission.title);

        return (
          <article
            key={mission.id}
            className={`ea-card flex flex-col justify-between gap-4 p-5 transition ${
              isCompletedToday ? "border-emerald-400 bg-[#f6fbf7]" : ""
            }`}
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="ea-tag">
                  {mission.music ? (
                    <>
                      <Music size={13} /> Música
                    </>
                  ) : (
                    <>
                      <Dumbbell size={13} /> Cámara
                    </>
                  )}
                </span>

                {isCompletedToday && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-extrabold text-emerald-800">
                    <CheckCircle2 size={13} /> Completada hoy
                  </span>
                )}
              </div>

              <h2 className="font-display text-xl font-black text-[#194b3c]">
                {mission.title}
              </h2>

              <p className="text-sm leading-6 text-[#60746a]">
                {mission.description}
              </p>

              <div className="flex flex-wrap gap-2 pt-1 text-xs font-bold text-[#53685b]">
                {mission.targetCount ? (
                  <span className="rounded-lg bg-[#f0f5e9] px-2.5 py-1">
                    Meta: {mission.targetCount} repeticiones
                  </span>
                ) : null}
                {mission.targetSeconds ? (
                  <span className="rounded-lg bg-[#f0f5e9] px-2.5 py-1">
                    Tiempo: {mission.targetSeconds} s
                  </span>
                ) : null}
                <span className="rounded-lg bg-[#f0f5e9] px-2.5 py-1 text-[#21866b]">
                  +50 pts
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onStart(mission)}
              className={`ea-button w-full ${
                isCompletedToday ? "ea-button-soft" : "ea-button-primary"
              }`}
            >
              {isCompletedToday ? (
                <>
                  <Sparkles size={16} /> Completada hoy · Repetir
                </>
              ) : (
                <>
                  <Play size={16} /> Iniciar reto
                </>
              )}
            </button>
          </article>
        );
      })}
    </div>
  );
}
