import { Clock3, Footprints, Music2, Sparkles, Target } from "lucide-react";
import type { Mission } from "./missions";

export default function MissionCards({
  missions,
  completedTitles,
  onStart,
}: {
  missions: Mission[];
  completedTitles: Set<string>;
  onStart: (mission: Mission) => void;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {missions.map((mission) => {
        const completed = completedTitles.has(mission.title);
        const Icon = mission.music
          ? Music2
          : mission.camera === "balance" || mission.category === "Coordinación"
          ? Target
          : Footprints;

        return (
          <article className="ea-card ea-mission" key={mission.id}>
            <span className="ea-mission-icon">
              <Icon size={21} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display font-extrabold text-[#194b3c]">{mission.title}</h3>
              </div>
              <p className="mt-1 text-xs font-bold text-[#829087]">
                {mission.category} · Nivel {mission.level.toLowerCase()}
              </p>
              <p className="mt-2 text-sm leading-5 text-[#66786e]">{mission.description}</p>
              {mission.camera && (
                <p className="mt-2 text-xs font-extrabold text-[#21866b]">
                  Meta: {mission.targetSeconds ? `${mission.targetSeconds} segundos` : `${mission.targetCount} repeticiones`}
                </p>
              )}
              {mission.music && (
                <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#eaf3e3] px-2.5 py-1 text-[.7rem] font-extrabold text-[#194b3c]">
                  <Music2 size={12} /> Pista bailable aleatoria al iniciar
                </span>
              )}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-xs font-bold text-[#809087]">
                  <span className="inline-flex items-center gap-1">
                    <Clock3 size={13} />
                    {mission.duration}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Sparkles size={13} />
                    {mission.points} puntos
                  </span>
                </span>
                <button
                  type="button"
                  className={`ea-button ${completed ? "ea-button-soft" : "ea-button-primary"} px-3 py-2 text-xs`}
                  onClick={() => onStart(mission)}
                >
                  {completed ? "Repetir reto" : "Iniciar reto"}
                </button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
