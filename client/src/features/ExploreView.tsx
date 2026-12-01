import {
  Compass,
  LocateFixed,
  MapPinned,
  Play,
  QrCode,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import MapCanvas, { type MapPin } from "./MapCanvas";
import MissionCards from "./MissionCards";
import { missionPosition, missions, type Mission } from "./missions";
import type { RoutePoint } from "./geometry";

const PROXIMITY_METERS = 120;

function distanceMeters(a: RoutePoint, b: RoutePoint): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export default function ExploreView({
  center,
  locationLoading,
  locationMessage,
  onLocate,
  completedTitles,
  avatarSrc,
  onStartMission,
  onScanEvent,
}: {
  center: RoutePoint | null;
  locationLoading: boolean;
  locationMessage: string;
  onLocate: () => void;
  completedTitles: Set<string>;
  avatarSrc?: string;
  onStartMission: (mission: Mission) => void;
  onScanEvent: () => void;
}) {
  const pins: MapPin[] = center
    ? [
        {
          id: "user-blue-dot",
          title: "Tu ubicación actual",
          position: center,
          kind: "user",
        },
        ...missions.map((mission, index) => ({
          id: mission.id,
          title: `Zona de encuentro: ${mission.title}`,
          position: missionPosition(center, index),
          kind: "mission" as const,
        })),
      ]
    : [];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="ea-kicker">Zonas de encuentro</span>
          <h1 className="font-display mt-1 text-3xl font-black text-[#194b3c] sm:text-4xl">
            ¿Qué zona de encuentro tienes cerca?
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#75847b]">
            Acércate a una zona de encuentro para habilitar su reto con cámara.
            Si estás lejos, no podrás iniciar el ejercicio hasta acercarte.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="ea-button ea-button-soft"
            onClick={onScanEvent}
          >
            <QrCode size={17} /> Escanear evento
          </button>
          <button
            type="button"
            className="ea-button ea-button-primary"
            onClick={onLocate}
            disabled={locationLoading}
          >
            <LocateFixed size={17} />
            {locationLoading
              ? "Buscando…"
              : center
              ? "Actualizar ubicación"
              : "Usar mi ubicación"}
          </button>
        </div>
      </header>

      {locationMessage && (
        <div className="ea-toast flex items-start gap-2 text-sm" role="status">
          <ShieldCheck size={17} className="mt-0.5 shrink-0" />
          <span>{locationMessage}</span>
        </div>
      )}

      <section className="ea-card p-3 sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            <span className="ea-stat-icon">
              <MapPinned size={18} />
            </span>
            <div>
              <h2 className="font-extrabold text-[#194b3c]">
                {center
                  ? "Zonas de encuentro en el mapa"
                  : "Zona de encuentro de muestra"}
              </h2>
              <p className="text-xs text-[#839087]">
                {center
                  ? `Radio permitido: ${PROXIMITY_METERS} m · Posición: ${center.lat.toFixed(
                      5
                    )}, ${center.lng.toFixed(5)}`
                  : "Activa el GPS para comprobar si estás cerca o lejos de cada zona de encuentro."}
              </p>
            </div>
          </div>
          <span className="ea-tag">
            <Compass size={13} />
            {center ? "GPS activo" : "Vista de muestra"}
          </span>
        </div>

        <div className="relative h-[300px] w-full overflow-hidden rounded-2xl border border-[#dce8d2] bg-[#eef5ea]">
          <MapCanvas
            center={center}
            pins={pins}
            avatarPosition={center}
            avatarSrc={avatarSrc}
            followUser={Boolean(center)}
            demoLabel="Zona de encuentro conceptual"
            className="map-live h-full w-full"
          />
        </div>

        <div className="mt-3 rounded-2xl border border-[#e3eadc] bg-[#fafcf7] p-3">
          <p className="mb-2.5 text-xs font-bold text-[#194b3c]">
            Zonas de encuentro (validación de distancia: ≤ {PROXIMITY_METERS}{" "}
            m):
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {missions.map((mission, index) => {
              const targetPos = center ? missionPosition(center, index) : null;
              const dist =
                center && targetPos
                  ? Math.round(distanceMeters(center, targetPos))
                  : null;
              const isNear = dist !== null ? dist <= PROXIMITY_METERS : false;
              const done = completedTitles.has(mission.title);

              return (
                <div
                  key={mission.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#dce8d2] bg-white px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-extrabold text-[#194b3c]">
                      Zona de encuentro #{index + 1} · {mission.title}
                    </div>
                    <div className="text-[11px] text-[#75847b]">
                      {dist === null
                        ? "Activa el GPS para medir distancia"
                        : isNear
                        ? `Cerca (${dist} m) · Puedes hacer el reto`
                        : `Lejos (${dist} m) · No puedes hacer el reto aún`}
                      {done ? " · Completada hoy" : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!isNear}
                    onClick={() => onStartMission(mission)}
                    className={`ea-button shrink-0 !px-2.5 !py-1.5 text-xs ${
                      isNear
                        ? "ea-button-primary"
                        : "ea-button-soft cursor-not-allowed opacity-50"
                    }`}
                  >
                    <Play size={13} /> {isNear ? "Iniciar" : "Lejos"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <span className="ea-kicker">Actividades con cámara</span>
            <h2 className="font-display mt-1 text-2xl font-black text-[#194b3c]">
              Misiones de movimiento
            </h2>
          </div>
          <span className="ea-tag">
            <Sparkles size={13} />
            {missions.length} disponibles
          </span>
        </div>
        <MissionCards
          missions={missions}
          completedTitles={completedTitles}
          onStart={onStartMission}
        />
      </section>

      <div className="rounded-2xl border border-[#dce8d2] bg-[#f0f5e9] px-4 py-3 text-xs leading-5 text-[#5f7466]">
        Muévete en una zona pública, segura y conocida. Detente para usar la
        cámara o escanear códigos QR.
      </div>
    </div>
  );
}
