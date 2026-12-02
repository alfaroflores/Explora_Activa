import { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Clock,
  Footprints,
  Pause,
  Play,
  RotateCcw,
  Route,
  Trash2,
  X,
} from "lucide-react";
import MapCanvas, { type MapPin } from "./MapCanvas";
import { formatDistance, formatDuration, type RoutePoint } from "./geometry";

interface ActivityItem {
  id: number | string;
  activityType?: string;
  title?: string;
  durationSeconds?: number;
  distanceMeters?: number;
  route?: RoutePoint[];
  routeData?: RoutePoint[];
  createdAt?: string | Date;
}

function isWalkOrRun(item: ActivityItem): boolean {
  const type = (item.activityType ?? "").toLowerCase();
  const title = (item.title ?? "").toLowerCase();
  return (
    type === "walking" ||
    type === "running" ||
    type === "walk" ||
    type === "run" ||
    title.includes("caminata") ||
    title.includes("running") ||
    title.includes("correr")
  );
}

function getItemRoute(item: ActivityItem): RoutePoint[] {
  if (Array.isArray(item.route) && item.route.length > 0) return item.route;
  if (Array.isArray(item.routeData) && item.routeData.length > 0) return item.routeData;
  return [];
}

function interpolateRoutePoint(route: RoutePoint[], progress: number): RoutePoint | null {
  if (route.length === 0) return null;
  if (route.length === 1 || progress <= 0) return route[0];
  if (progress >= 1) return route[route.length - 1];

  const scaled = progress * (route.length - 1);
  const index = Math.floor(scaled);
  const localT = scaled - index;
  const startPt = route[index];
  const endPt = route[Math.min(index + 1, route.length - 1)];

  return {
    lat: startPt.lat + (endPt.lat - startPt.lat) * localT,
    lng: startPt.lng + (endPt.lng - startPt.lng) * localT,
  };
}

export default function HistoryView({
  activities = [],
  avatarSrc,
  onDeleteActivity,
}: {
  activities?: ActivityItem[];
  avatarSrc?: string;
  onDeleteActivity?: (id: number | string) => void;
}) {
  const walkAndRunItems = useMemo(
    () => activities.filter(isWalkOrRun),
    [activities]
  );

  const [selectedId, setSelectedId] = useState<number | string | null>(
    walkAndRunItems[0]?.id ?? null
  );
  const [pendingDeleteItem, setPendingDeleteItem] = useState<ActivityItem | null>(null);
  const [isPlayingReplay, setIsPlayingReplay] = useState(false);
  const [replayProgress, setReplayProgress] = useState(0);

  const selectedItem =
    walkAndRunItems.find((item) => item.id === selectedId) ??
    walkAndRunItems[0] ??
    null;

  const selectedRoute = useMemo(
    () => (selectedItem ? getItemRoute(selectedItem) : []),
    [selectedItem]
  );

  // Reinicia el replay al cambiar de recorrido seleccionado
  useEffect(() => {
    setIsPlayingReplay(false);
    setReplayProgress(0);
  }, [selectedItem?.id]);

  // Avance suave de la animación del avatar a lo largo de la ruta
  useEffect(() => {
    if (!isPlayingReplay || selectedRoute.length < 2) return;

    let rafId = 0;
    let lastTime = performance.now();
    const durationMs = Math.max(4500, Math.min(16000, selectedRoute.length * 450));

    const step = (now: number) => {
      const dt = now - lastTime;
      lastTime = now;

      setReplayProgress((prev) => {
        const next = prev + dt / durationMs;
        if (next >= 1) {
          setIsPlayingReplay(false);
          return 1;
        }
        return next;
      });

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlayingReplay, selectedRoute]);

  const animatedAvatarPosition = useMemo(() => {
    if (selectedRoute.length === 0) return null;
    if (!isPlayingReplay && replayProgress === 0) {
      return selectedRoute[selectedRoute.length - 1];
    }
    return interpolateRoutePoint(selectedRoute, replayProgress);
  }, [selectedRoute, isPlayingReplay, replayProgress]);

  const pins: MapPin[] = useMemo(() => {
    if (selectedRoute.length === 0) return [];
    const list: MapPin[] = [
      {
        id: "route-start",
        title: "Inicio",
        position: selectedRoute[0],
        kind: "start",
      },
    ];
    if (selectedRoute.length > 1) {
      list.push({
        id: "route-end",
        title: "Meta / Fin",
        position: selectedRoute[selectedRoute.length - 1],
        kind: "finish",
      });
    }
    return list;
  }, [selectedRoute]);

  const handleToggleReplay = () => {
    if (selectedRoute.length < 2) return;
    if (isPlayingReplay) {
      setIsPlayingReplay(false);
      return;
    }
    if (replayProgress >= 1) {
      setReplayProgress(0);
    }
    setIsPlayingReplay(true);
  };

  const handleResetReplay = () => {
    setIsPlayingReplay(false);
    setReplayProgress(0);
  };

  const confirmDelete = () => {
    if (!pendingDeleteItem) return;
    onDeleteActivity?.(pendingDeleteItem.id);
    if (selectedId === pendingDeleteItem.id) {
      setSelectedId(null);
    }
    setPendingDeleteItem(null);
  };

  return (
    <div className="space-y-6">
      <header>
        <span className="ea-kicker">Caminata y running</span>
        <h1 className="font-display mt-1 text-3xl font-black text-[#194b3c] sm:text-4xl">
          Historial de recorridos
        </h1>
        <p className="mt-2 text-sm text-[#75847b]">
          Aquí se guardan únicamente tus sesiones de caminata y running.
        </p>
      </header>

      {walkAndRunItems.length === 0 ? (
        <div className="ea-card p-6 text-center text-sm text-[#60746a]">
          Aún no tienes recorridos de caminata o running guardados en tu historial.
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            {walkAndRunItems.map((item) => {
              const isSelected = selectedItem?.id === item.id;
              const dateLabel = item.createdAt
                ? new Date(item.createdAt).toLocaleDateString("es-PE", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })
                : "Reciente";

              return (
                <div
                  key={String(item.id)}
                  className={`ea-card flex items-center justify-between gap-3 p-4 transition ${
                    isSelected ? "ring-2 ring-[#21866b]" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-2 text-sm font-extrabold text-[#194b3c]">
                      <Footprints size={16} className="shrink-0 text-[#21866b]" />
                      <span className="truncate">{item.title || "Recorrido"}</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-[#66786e]">
                      <span className="inline-flex items-center gap-1">
                        <Route size={13} />
                        {formatDistance(item.distanceMeters ?? 0)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock size={13} />
                        {formatDuration(item.durationSeconds ?? 0)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar size={13} />
                        {dateLabel}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPendingDeleteItem(item)}
                    className="ea-button ea-button-soft shrink-0 !p-2 text-rose-700 hover:bg-rose-50"
                    title="Eliminar recorrido"
                    aria-label={`Eliminar ${item.title || "recorrido"}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-7">
            <div className="ea-card space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-extrabold text-[#194b3c]">
                    {selectedItem?.title || "Mapa del recorrido"}
                  </h2>
                  <p className="text-xs text-[#75847b]">
                    Distancia: {formatDistance(selectedItem?.distanceMeters ?? 0)} ·
                    Tiempo: {formatDuration(selectedItem?.durationSeconds ?? 0)}
                  </p>
                </div>

                {selectedRoute.length > 1 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleToggleReplay}
                      className="ea-button ea-button-primary !px-3 !py-1.5 text-xs"
                    >
                      {isPlayingReplay ? (
                        <>
                          <Pause size={14} /> Pausar recorrido
                        </>
                      ) : (
                        <>
                          <Play size={14} /> Ver avatar caminar
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleResetReplay}
                      className="ea-button ea-button-soft !px-2.5 !py-1.5 text-xs"
                      title="Reiniciar animación"
                      aria-label="Reiniciar animación"
                    >
                      <RotateCcw size={14} />
                    </button>
                  </div>
                )}
              </div>

              {selectedRoute.length > 1 && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-semibold text-[#60746a]">
                    <span>
                      {isPlayingReplay
                        ? "Tu avatar está recorriendo la ruta..."
                        : replayProgress > 0
                        ? "Animación en pausa o finalizada"
                        : "Listo para reproducir el recorrido"}
                    </span>
                    <span>{Math.round(replayProgress * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(replayProgress * 100)}
                    onChange={(e) => {
                      setIsPlayingReplay(false);
                      setReplayProgress(Number(e.target.value) / 100);
                    }}
                    className="h-2 w-full cursor-pointer accent-[#21866b]"
                    aria-label="Progreso del recorrido del avatar"
                  />
                </div>
              )}

              <MapCanvas
                center={animatedAvatarPosition ?? selectedRoute[0] ?? null}
                pins={pins}
                route={selectedRoute}
                avatarPosition={animatedAvatarPosition}
                avatarSrc={avatarSrc}
                followUser={isPlayingReplay}
                showRadar={false}
                demoLabel="Recorrido guardado"
              />
            </div>
          </div>
        </div>
      )}

      {pendingDeleteItem && (
        <div
          data-exercise-modal="true"
          className="ea-modal-backdrop"
          role="presentation"
          onClick={() => setPendingDeleteItem(null)}
        >
          <section
            className="ea-modal max-w-md"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-delete-history-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="ea-kicker text-rose-700">Confirmar eliminación</span>
                <h2
                  id="confirm-delete-history-title"
                  className="font-display mt-1 text-xl font-black text-[#194b3c]"
                >
                  ¿Deseas eliminar este recorrido?
                </h2>
                <p className="mt-2 text-sm text-[#66786e]">
                  Vas a eliminar{" "}
                  <strong className="text-[#194b3c]">
                    {pendingDeleteItem.title || "este recorrido"}
                  </strong>{" "}
                  de tu historial. Esta acción no se puede deshacer.
                </p>
              </div>
              <button
                type="button"
                className="ea-button ea-button-soft !p-2"
                onClick={() => setPendingDeleteItem(null)}
                aria-label="Cancelar"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                className="ea-button ea-button-soft"
                onClick={() => setPendingDeleteItem(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="ea-button bg-rose-600 text-white hover:bg-rose-700"
                onClick={confirmDelete}
              >
                <Trash2 size={16} /> Sí, eliminar
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
