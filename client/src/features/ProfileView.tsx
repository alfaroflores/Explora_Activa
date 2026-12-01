import {
  Award,
  CalendarDays,
  Dumbbell,
  Flame,
  Footprints,
  Pencil,
  PersonStanding,
  Sparkles,
  Target,
} from "lucide-react";
import { resolveAvatarSrc } from "./AvatarSetup";
import type { ExploraActivity, ExploraProfile } from "./types";

function getSafeNumber(value: unknown, fallback = 0): number {
  const num = typeof value === "number" ? value : Number(value);
  return Number.isFinite(num) ? num : fallback;
}

const badgeList = [
  {
    key: "primer-paso",
    title: "Primer paso",
    subtitle: "Completa tu primera actividad",
    icon: Footprints,
    test: (p: ExploraProfile, activities: ExploraActivity[]) =>
      getSafeNumber(p.totalActivities, activities.length) >= 1,
  },
  {
    key: "constancia",
    title: "Movimiento constante",
    subtitle: "Llega a cinco actividades",
    icon: Target,
    test: (p: ExploraProfile, activities: ExploraActivity[]) =>
      getSafeNumber(p.totalActivities, activities.length) >= 5,
  },
  {
    key: "racha-3",
    title: "Tres días en marcha",
    subtitle: "Mantén tu racha tres días",
    icon: Flame,
    test: (p: ExploraProfile) => getSafeNumber(p.streakDays, 0) >= 3,
  },
  {
    key: "ruta-activa",
    title: "Ruta activa",
    subtitle: "Corre 500 metros en una ruta",
    icon: Award,
    test: (_p: ExploraProfile, activities: ExploraActivity[]) =>
      activities.some(
        (activity) =>
          activity.activityType === "running" &&
          getSafeNumber(activity.distanceMeters, 0) >= 500
      ),
  },
  {
    key: "equilibrio-explorador",
    title: "Equilibrio explorador",
    subtitle: "Mantén el equilibrio y completa el reto",
    icon: PersonStanding,
    test: (_p: ExploraProfile, activities: ExploraActivity[]) =>
      activities.some(
        (activity) =>
          activity.activityType === "mission" &&
          activity.title === "Equilibrio explorador"
      ),
  },
  {
    key: "evento-10-flexiones-camara",
    title: "Desafío del evento",
    subtitle: "Completa 10 flexiones con cámara",
    icon: Dumbbell,
    test: (_p: ExploraProfile, activities: ExploraActivity[]) =>
      activities.some(
        (activity) =>
          activity.activityType === "mission" &&
          activity.title === "10 flexiones con cámara"
      ),
  },
];

export default function ProfileView({
  profile,
  activities,
  onEdit,
}: {
  profile: ExploraProfile;
  activities: ExploraActivity[];
  onEdit: () => void;
}) {
  const avatarSrc = resolveAvatarSrc(profile.avatarKey);
  const rawPoints =
    (profile as ExploraProfile & { points?: unknown }).totalPoints ??
    (profile as ExploraProfile & { points?: unknown }).points;
  const totalPoints = Math.max(0, Math.floor(getSafeNumber(rawPoints, 0)));
  const totalActivities = Math.max(
    0,
    Math.floor(getSafeNumber(profile.totalActivities, activities.length))
  );
  const streakDays = Math.max(0, Math.floor(getSafeNumber(profile.streakDays, 0)));
  const level = Math.max(1, Math.floor(totalPoints / 100) + 1);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="ea-kicker">Mi perfil</span>
          <h1 className="font-display mt-1 text-3xl font-black text-[#194b3c]">
            Tu camino hasta ahora
          </h1>
          <p className="mt-1 text-sm text-[#75847b]">
            La racha cuenta los días con al menos una actividad completada, no
            las visitas a la app.
          </p>
        </div>
        <button
          type="button"
          className="ea-button ea-button-soft"
          onClick={onEdit}
        >
          <Pencil size={16} /> Editar avatar
        </button>
      </header>

      <section className="ea-card flex flex-col items-center gap-5 p-6 sm:flex-row sm:p-8">
        <img
          className="ea-profile-photo"
          src={avatarSrc}
          alt={`Avatar de ${profile.displayName}`}
        />
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <span className="ea-tag">
            <Sparkles size={14} /> Explorador nivel {level}
          </span>
          <h2 className="font-display mt-2 text-2xl font-black text-[#194b3c]">
            {profile.displayName}
          </h2>
          <p className="mt-1 text-sm text-[#75847b]">
            Cada reto suma experiencia. Puedes cambiar tu nombre y personaje
            cuando quieras.
          </p>
        </div>
        <div className="rounded-2xl bg-[#fff5df] px-5 py-4 text-center">
          <Flame className="mx-auto text-[#eb934b]" size={24} />
          <div className="font-display mt-1 text-3xl font-black text-[#704b2b]">
            {streakDays}
          </div>
          <div className="text-xs font-bold text-[#8a704e]">días de racha</div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          {
            icon: Footprints,
            value: totalActivities,
            label: "Actividades completadas",
          },
          {
            icon: Sparkles,
            value: totalPoints,
            label: "Puntos de exploración",
          },
          {
            icon: CalendarDays,
            value: profile.lastActivityDate ?? "—",
            label: "Último día activo",
          },
        ].map(({ icon: Icon, value, label }) => (
          <div className="ea-card ea-stat" key={label}>
            <span className="ea-stat-icon">
              <Icon size={20} />
            </span>
            <div className="min-w-0">
              <div className="ea-stat-value truncate">{value}</div>
              <div className="ea-stat-label">{label}</div>
            </div>
          </div>
        ))}
      </div>

      <section className="ea-card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <span className="ea-kicker">Progresión</span>
            <h2 className="font-display mt-1 text-xl font-black text-[#194b3c]">
              Insignias
            </h2>
          </div>
          <Award className="text-[#21866b]" />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {badgeList.map(({ key, title, subtitle, icon: Icon, test }) => {
            const earned = test(profile, activities);
            return (
              <div
                key={key}
                className={`rounded-2xl border p-4 ${
                  earned
                    ? "border-[#dce9c8] bg-[#f4f8ed]"
                    : "border-[#edf0e8] bg-[#fafaf7] opacity-70"
                }`}
              >
                <span
                  className={`ea-badge ${
                    key === "evento-10-flexiones-camara"
                      ? "ea-badge-special"
                      : ""
                  } ${earned ? "" : "grayscale"}`}
                >
                  <Icon size={20} />
                </span>
                <div className="mt-3 font-extrabold text-[#194b3c]">
                  {title}
                </div>
                <p className="mt-1 text-xs leading-5 text-[#75847b]">
                  {subtitle}
                </p>
                <span className="mt-2 inline-block text-[.68rem] font-extrabold uppercase tracking-wide text-[#6a8b50]">
                  {earned ? "Desbloqueada" : "Por descubrir"}
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
