import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronRight,
  Clock3,
  Footprints,
  Map,
  Play,
  Route as RouteIcon,
} from "lucide-react";
import MapCanvas, { type MapPin } from "./MapCanvas";
import {
  formatDistance,
  formatDuration,
  totalDistance,
  type RoutePoint,
} from "./geometry";
import type { ExploraActivity } from "./types";

function extractRoute(activity: ExploraActivity): RoutePoint[] {
  const raw =
    (activity as ExploraActivity & { route?: unknown; routeData?: unknown })
      .routeData ?? (activity as ExploraActivity & { route?: unknown }).route;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((pt) => {
      if (!pt || typeof pt !== "object") return null;
      const lat = Number((pt as { lat?: unknown }).lat);
      const lng = Number((pt as { lng?: unknown }).lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      return { lat, lng };
    })
    .filter((pt): pt is RoutePoint => pt !== null);
}

function getSafeDistanceMeters(
  activity: ExploraActivity,
  route: RoutePoint[]
): number {
  const rawDist = (activity as ExploraActivity & { distanceMeters?: unknown })
    .distanceMeters;
  const parsed = typeof rawDist === "number" ? rawDist : Number(rawDist);
  if (Number.isFinite(parsed) && parsed > 0) return parsed;
  const computed = totalDistance(route);
  return Number.isFinite(computed) && computed >= 0 ? computed : 0;
}

function getSafeDurationSeconds(activity: ExploraActivity): number {
  const rawDur = (activity as ExploraActivity & { durationSeconds?: unknown })
    .durationSeconds;
  const parsed = typeof rawDur === "number" ? rawDur : Number(rawDur);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 0;
}

function ReplayDialog({
  activity,
  avatarSrc,
  onClose,
}: {
  activity: ExploraActivity;
  avatarSrc?: string;
  onClose: () => void;
}) {
  const route = useMemo(() => extractRoute(activity), [activity]);
  const distanceMeters = useMemo(
    () => getSafeDistanceMeters(activity, route),
    [activity, route]
  );
  const durationSeconds = useMemo(
    () => getSafeDurationSeconds(activity),
    [activity]
  );
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    setProgress(0);
    setPlaying(true);
  }, [activity.id]);

  useEffect(() => {
    if (!playing || route.length < 2) return;
    const timer = window.setInterval(() => {
      setProgress((value) => {
        if (value >= route.length - 1) return 0;
        return value + 1;
      });
    }, 260);
    return () => window.clearInterval(timer);
  }, [playing, route.length]);

  const activePoint = route[progress] ?? route[0] ?? null;

  const pins: MapPin[] = useMemo(
    () =>
      route.length > 1
        ? [
            { id: "inicio", title: "Inicio", position: route[0], kind: "start" },
            {
              id: "fin",
              title: "Final",
              position: route[route.length - 1],
              kind: "finish",
            },
          ]
        : [],
    [route]
  );

  return (
    <div
      className="ea-modal-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <section
        className="ea-modal max-w-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="replay-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="ea-kicker">Ruta privada</span>
            <h2
              id="replay-title"
              className="font-display mt-1 text-2xl font-black text-[#194b3c]"
            >
              {activity.title}
            </h2>
          </div>
          <button
            className="ea-button ea-button-soft"
            type="button"
            onClick={onClose}
          >
            Cerrar
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="ea-tag">
            <Footprints size={14} />
            {formatDistance(distanceMeters)}
          </div>
          <div className="ea-tag">
            <Clock3 size={14} />
            {formatDuration(durationSeconds)}
          </div>
          <div className="ea-tag">
            <Play size={14} />
            {route.length > 1
              ? `Paso ${Math.min(progress + 1, route.length)} / ${route.length}`
              : "Avatar en movimiento"}
          </div>
        </div>

        <div className="ea-replay-map mt-4 min-h-[280px] w-full overflow-hidden rounded-2xl">
          <MapCanvas
            key={`replay-stable-${activity.id}`}
            center={route[0] ?? null}
            route={route}
            pins={pins}
            avatarPosition={activePoint}
            avatarSrc={avatarSrc}
            followUser={false}
            className="h-full w-full"
          />
        </div>

        {route.length < 2 && (
          <p className="mt-3 text-sm text-[#75847b]">
            Esta actividad no tiene suficientes puntos GPS guardados para dibujar
            una ruta.
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[#75847b]">
            El recorrido solo está visible en tu cuenta.
          </span>
          <button
            className="ea-button ea-button-soft"
            type="button"
            onClick={() => {
              setProgress(0);
              setPlaying(true);
            }}
          >
            <Play size={15} /> Volver a reproducir
          </button>
        </div>
      </section>
    </div>
  );
}

export default function HistoryView({
  activities,
  avatarSrc,
}: {
  activities: ExploraActivity[];
  avatarSrc?: string;
}) {
  const [selected, setSelected] = useState<ExploraActivity | null>(null);

  return (
    <div className="space-y-5">
      <header>
        <span className="ea-kicker">Tu historial</span>
        <h1 className="font-display mt-1 text-3xl font-black text-[#194b3c]">
          Actividades guardadas
        </h1>
        <p className="mt-2 text-sm text-[#75847b]">
          Tus rutas son privadas. Elige una para ver cómo el avatar recorre el
          mapa.
        </p>
      </header>

      {activities.length === 0 ? (
        <div className="ea-card p-8 text-center">
          <span className="ea-stat-icon mx-auto">
          </span>
          <h2 className="font-display mt-3 text-xl font-black text-[#194b3c]">
            Tu primer recorrido aparecerá aquí
          </h2>
          <p className="mt-2 text-sm text-[#75847b]">
            Completa un reto o guarda una ruta de Ruta Activa.
          </p>
        </div>
      ) : (
        <div className="grid gap-3">
          {activities.map((activity) => {
            const route = extractRoute(activity);
            const distanceMeters = getSafeDistanceMeters(activity, route);
            const durationSeconds = getSafeDurationSeconds(activity);
            const dateObj = new Date(activity.createdAt);
            const dateLabel = Number.isNaN(dateObj.getTime())
              ? "Hoy"
              : dateObj.toLocaleDateString("es-ES", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                });

            return (
              <article
                key={activity.id}
                className="ea-card flex flex-wrap items-center gap-4 p-4"
              >
                <span className="ea-stat-icon">
                  <RouteIcon size={20} />
                </span>
                <div className="min-w-[9rem] flex-1">
                  <div className="font-extrabold text-[#194b3c]">
                    {activity.title}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#75847b]">
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays size={13} />
                      {dateLabel}
                    </span>
                    <span>
                      {activity.activityType === "running"
                        ? "Running"
                        : activity.activityType === "walking"
                        ? "Caminata"
                        : "Misión"}
                    </span>
                  </div>
                </div>
                <div className="text-sm font-bold text-[#486253]">
                  {formatDistance(distanceMeters)} ·{" "}
                  {formatDuration(durationSeconds)}
                </div>
                <button
                  className="ea-button ea-button-soft"
                  type="button"
                  onClick={() => setSelected(activity)}
                >
                  Ver recorrido <ChevronRight size={15} />
                </button>
              </article>
            );
          })}
        </div>
      )}

      {selected && (
        <ReplayDialog
          activity={selected}
          avatarSrc={avatarSrc}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
