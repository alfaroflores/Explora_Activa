import {
  Activity,
  AlertTriangle,
  Footprints,
  LocateFixed,
  MapPin,
  Pause,
  Play,
  Route as RouteIcon,
  ShieldCheck,
  StopCircle,
} from "lucide-react";
import { useMemo, useState } from "react";
import MapCanvas, { type MapPin as RoutePin } from "./MapCanvas";
import {
  formatDistance,
  formatDuration,
  totalDistance,
  type RoutePoint,
} from "./geometry";
import { useRouteTracker } from "./useRouteTracker";

type Tracker = ReturnType<typeof useRouteTracker>;
type ActivityKind = "walking" | "running";

const demoPath: RoutePoint[] = [
  { lat: 37.7749, lng: -122.4194 },
  { lat: 37.7754, lng: -122.4188 },
  { lat: 37.775, lng: -122.4176 },
  { lat: 37.776, lng: -122.4168 },
  { lat: 37.7767, lng: -122.4175 },
];

function safeMeters(raw: unknown, fallbackPoints: RoutePoint[]): number {
  const num = typeof raw === "number" ? raw : Number(raw);
  if (Number.isFinite(num) && num >= 0) return num;
  const computed = totalDistance(fallbackPoints);
  return Number.isFinite(computed) && computed >= 0 ? computed : 0;
}

function safeSeconds(raw: unknown): number {
  const num = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(num) && num >= 0 ? Math.floor(num) : 0;
}

export default function RouteView({
  tracker,
  avatarSrc,
  onSave,
}: {
  tracker: Tracker;
  avatarSrc?: string;
  onSave: (data: {
    activityType: ActivityKind;
    title: string;
    durationSeconds: number;
    route: RoutePoint[];
    distanceMeters?: number;
  }) => Promise<void>;
}) {
  const [activityType, setActivityType] = useState<ActivityKind>("running");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);

  const currentDistance = safeMeters(tracker.distanceMeters, tracker.points);
  const currentSeconds = safeSeconds(tracker.seconds);

  const finishAndSave = async () => {
    const result = tracker.finish();
    const cleanRoute = Array.isArray(result.route) ? result.route : [];
    const finalMeters = safeMeters(result.distanceMeters, cleanRoute);
    const finalSecs = safeSeconds(result.durationSeconds);

    setNotice("");
    if (cleanRoute.length < 2) {
      setNotice(
        "Aún no hay suficientes puntos GPS para guardar el recorrido. Espera a que se registren al menos dos ubicaciones y vuelve a intentarlo."
      );
      return;
    }
    if (finalSecs < 60 && finalMeters < 100) {
      setNotice(
        "Para que cuente como actividad completa, registra al menos un minuto o 100 metros."
      );
      return;
    }
    setSaving(true);
    try {
      await onSave({
        activityType,
        title:
          activityType === "running"
            ? "Ruta Activa · Running"
            : "Ruta Activa · Caminata",
        durationSeconds: finalSecs,
        route: cleanRoute,
        distanceMeters: finalMeters,
      });
      tracker.reset();
      setNotice(
        "Ruta guardada en tu historial privado. ¡Tu actividad ya cuenta para la racha de hoy!"
      );
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "No se pudo guardar la ruta."
      );
    } finally {
      setSaving(false);
    }
  };

  const latestPoint =
    tracker.points.length > 0
      ? tracker.points[tracker.points.length - 1]
      : null;
  const center = tracker.points[0] ?? latestPoint ?? null;

  const pins: RoutePin[] = useMemo(() => {
    if (tracker.points.length === 0) return [];
    const list: RoutePin[] = [];
    if (tracker.points.length > 1) {
      list.push({
        id: "route-start",
        title: "Inicio",
        position: tracker.points[0],
        kind: "start",
      });
    }
    list.push({
      id: "route-user-blue",
      title: "Tu ubicación actual",
      position: tracker.points[tracker.points.length - 1],
      kind: "user",
    });
    return list;
  }, [tracker.points]);

  return (
    <div className="space-y-6">
      <header>
        <span className="ea-kicker">Seguimiento GPS</span>
        <h1 className="font-display mt-1 text-3xl font-black text-[#194b3c] sm:text-4xl">
          Ruta Activa
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#75847b]">
          Inicia tu caminata o carrera, detén el cronómetro cuando lo necesites
          y guarda el trazado para verlo con tu avatar.
        </p>
      </header>

      {notice && (
        <div className="ea-toast flex items-start gap-2 text-sm" role="status">
          <ShieldCheck size={17} className="mt-0.5 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <section className="grid gap-5 xl:grid-cols-[.85fr_1.15fr]">
        <div className="ea-card p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <span className="ea-stat-icon">
              <Activity size={20} />
            </span>
            <h2 className="font-display text-xl font-black text-[#194b3c]">
              Tu sesión
            </h2>
          </div>

          {!tracker.isActive && tracker.points.length === 0 ? (
            <>
              <p className="mt-4 text-sm text-[#75847b]">
                Escoge el tipo de recorrido y comienza cuando estés en un lugar
                seguro.
              </p>
              <div className="mt-5 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  className={`rounded-2xl border p-4 text-left ${
                    activityType === "walking"
                      ? "border-[#21866b] bg-[#f0f6e9]"
                      : "border-[#e7eae2]"
                  }`}
                  onClick={() => setActivityType("walking")}
                >
                  <Footprints className="text-[#21866b]" />
                  <div className="mt-2 font-extrabold text-[#194b3c]">
                    Caminata
                  </div>
                  <div className="text-xs text-[#829087]">A tu ritmo</div>
                </button>
                <button
                  type="button"
                  className={`rounded-2xl border p-4 text-left ${
                    activityType === "running"
                      ? "border-[#21866b] bg-[#f0f6e9]"
                      : "border-[#e7eae2]"
                  }`}
                  onClick={() => setActivityType("running")}
                >
                  <Activity className="text-[#21866b]" />
                  <div className="mt-2 font-extrabold text-[#194b3c]">
                    Running
                  </div>
                  <div className="text-xs text-[#829087]">
                    Corre con seguridad
                  </div>
                </button>
              </div>
              <button
                type="button"
                className="ea-button ea-button-primary mt-5 w-full"
                onClick={() => {
                  setNotice("");
                  setDemoOpen(false);
                  tracker.start();
                }}
              >
                <Play size={17} /> Iniciar{" "}
                {activityType === "running" ? "running" : "caminata"}
              </button>
              <button
                type="button"
                className="ea-button ea-button-soft mt-3 w-full text-sm"
                onClick={() => setDemoOpen(true)}
              >
                <MapPin size={16} /> Ver un recorrido de demostración
              </button>
            </>
          ) : tracker.isActive ? (
            <>
              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#f5f7ef] p-4">
                  <div className="text-xs font-bold uppercase tracking-wide text-[#839087]">
                    Tiempo
                  </div>
                  <div className="font-display mt-1 text-3xl font-black tabular-nums text-[#194b3c]">
                    {formatDuration(currentSeconds)}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#f5f7ef] p-4">
                  <div className="text-xs font-bold uppercase tracking-wide text-[#839087]">
                    Distancia
                  </div>
                  <div className="font-display mt-1 text-3xl font-black text-[#194b3c]">
                    {formatDistance(currentDistance)}
                  </div>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-2 text-sm text-[#62756a]">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    tracker.isRunning
                      ? "animate-pulse bg-blue-600"
                      : "bg-[#829087]"
                  }`}
                />
                {tracker.isRunning
                  ? "GPS y cronómetro activos · Avatar siguiéndote"
                  : "Sesión en pausa"}
              </div>
              {tracker.gpsMessage && (
                <div className="mt-3 flex items-start gap-2 rounded-xl bg-[#fff7e9] p-3 text-xs text-[#75582f]">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                  <span>{tracker.gpsMessage}</span>
                </div>
              )}
              <div className="mt-5 grid grid-cols-2 gap-3">
                <button
                  className="ea-button ea-button-soft w-full"
                  type="button"
                  onClick={tracker.isRunning ? tracker.pause : tracker.resume}
                >
                  {tracker.isRunning ? (
                    <>
                      <Pause size={16} /> Pausar
                    </>
                  ) : (
                    <>
                      <Play size={16} /> Continuar
                    </>
                  )}
                </button>
                <button
                  className="ea-button ea-button-primary w-full"
                  type="button"
                  onClick={finishAndSave}
                  disabled={saving}
                >
                  <StopCircle size={16} /> Finalizar y guardar
                </button>
              </div>
              <p className="mt-3 text-xs leading-5 text-[#839087]">
                La beta solicita ubicación mientras la sesión está activa. Un
                recorrido cuenta para la racha al registrar al menos 1 minuto o
                100 metros.
              </p>
            </>
          ) : (
            <>
              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#f5f7ef] p-4">
                  <div className="text-xs font-bold uppercase tracking-wide text-[#839087]">
                    Tiempo
                  </div>
                  <div className="font-display mt-1 text-3xl font-black tabular-nums text-[#194b3c]">
                    {formatDuration(currentSeconds)}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#f5f7ef] p-4">
                  <div className="text-xs font-bold uppercase tracking-wide text-[#839087]">
                    Distancia
                  </div>
                  <div className="font-display mt-1 text-3xl font-black text-[#194b3c]">
                    {formatDistance(currentDistance)}
                  </div>
                </div>
              </div>
              {tracker.points.length > 1 && (
                <button
                  className="ea-button ea-button-primary mt-4 w-full"
                  onClick={finishAndSave}
                  disabled={saving}
                >
                  <StopCircle size={16} /> Guardar ruta registrada
                </button>
              )}
              <button
                type="button"
                className="ea-button ea-button-soft mt-3 w-full text-sm"
                onClick={() => {
                  tracker.reset();
                  setNotice("");
                }}
              >
                Descartar / volver a empezar
              </button>
            </>
          )}

          <div className="mt-4 rounded-xl bg-[#f0f6e9] p-3 text-xs leading-5 text-[#617267]">
            <ShieldCheck size={15} className="mr-1 inline text-[#21866b]" />
            Tu ruta queda privada. El GPS puede desviarse; úsalo como referencia
            recreativa y guarda el teléfono mientras te desplazas.
          </div>
        </div>

        <div className="ea-card p-3 sm:p-4">
          <div className="mb-3 flex items-center justify-between gap-3 px-1">
            <div>
              <span className="ea-kicker">Mapa de ruta</span>
              <p className="font-extrabold text-[#194b3c]">
                {tracker.points.length > 1
                  ? "Recorrido en curso"
                  : "Tu trayecto aparecerá aquí"}
              </p>
            </div>
            <span className="ea-tag">
              <LocateFixed size={13} />
              {tracker.points.length > 0 ? "GPS" : "En espera"}
            </span>
          </div>
          <div className="h-[360px] w-full overflow-hidden rounded-2xl border border-[#dce8d2] bg-[#eef5ea]">
            <MapCanvas
              key="route-live-canvas"
              center={center}
              pins={pins}
              route={tracker.points}
              avatarPosition={latestPoint}
              avatarSrc={avatarSrc}
              followUser={tracker.isRunning}
              demoLabel="Mapa de demostración · activa el GPS para registrar"
              className="map-live h-full w-full"
            />
          </div>
          <p className="px-2 pt-3 text-xs text-[#839087]">
            Puntos GPS guardados: {tracker.points.length}
          </p>
        </div>
      </section>

      {demoOpen && (
        <div
          className="ea-modal-backdrop"
          role="presentation"
          onClick={() => setDemoOpen(false)}
        >
          <section
            className="ea-modal max-w-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="demo-route-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="ea-kicker">Modo de muestra</span>
                <h2
                  id="demo-route-title"
                  className="font-display mt-1 text-2xl font-black text-[#194b3c]"
                >
                  Así se vería una ruta guardada
                </h2>
              </div>
              <button
                className="ea-button ea-button-soft"
                type="button"
                onClick={() => setDemoOpen(false)}
              >
                Cerrar
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="ea-stat ea-card">
                <span className="ea-stat-icon">
                  <Activity size={18} />
                </span>
                <div>
                  <div className="ea-stat-value">18:32</div>
                  <div className="ea-stat-label">Tiempo de ejemplo</div>
                </div>
              </div>
              <div className="ea-stat ea-card">
                <span className="ea-stat-icon">
                  <RouteIcon size={18} />
                </span>
                <div>
                  <div className="ea-stat-value">2.4 km</div>
                  <div className="ea-stat-label">Distancia ilustrativa</div>
                </div>
              </div>
            </div>
            <div className="mt-4 h-[300px] w-full overflow-hidden rounded-2xl">
              <MapCanvas
                center={demoPath[0]}
                route={demoPath}
                avatarPosition={demoPath[0]}
                avatarSrc={avatarSrc}
                demoLabel="Recorrido simulado · no usa GPS ni se guarda"
                className="map-live h-full w-full"
              />
            </div>
            <p className="mt-3 text-sm text-[#75847b]">
              Esta demostración no es una actividad real y no suma puntos ni
              racha.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
