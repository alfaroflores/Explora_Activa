import { useState } from "react";
import {
  Compass,
  LocateFixed,
  MapPinned,
  Play,
  QrCode,
  Radar,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import MapCanvas, { type MapPin } from "./MapCanvas";
import MissionCards from "./MissionCards";
import { missionPosition, missions, type Mission } from "./missions";
import type { RoutePoint } from "./geometry";

const RADAR_RADIUS_METERS = 120;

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
  const [radarNotice, setRadarNotice] = useState("");

  const missionEntries = missions.map((mission, index) => {
    const position = center ? missionPosition(center, index) : null;
    const dist =
      center && position ? Math.round(distanceMeters(center, position)) : null;
    const inRadar = dist !== null ? dist <= RADAR_RADIUS_METERS : false;
    const done = completedTitles.has(mission.title);
    return { mission, index, position, dist, inRadar, done };
  });

  const handleTryMission = (
    mission: Mission,
    inRadar: boolean,
    dist: number | null
  ) => {
    if (!center || dist === null) {
      setRadarNotice("Activa el GPS para que el radar detecte los ejercicios cercanos.");
      return;
    }
    if (!inRadar) {
      setRadarNotice(
        `"${mission.title}" está a ${dist} m y aún no toca tu radar (${RADAR_RADIUS_METERS} m). Acércate para desbloquearlo.`
      );
      return;
    }
    setRadarNotice("");
    onStartMission(mission);
  };

  const pins: MapPin[] = center
    ? [
        {
          id: "user-radar-center",
          title: "Tu radar",
          position: center,
          kind: "user",
          inRadar: true,
        },
        ...missionEntries
          .filter((item): item is typeof item & { position: RoutePoint } =>
            Boolean(item.position)
          )
          .map(({ mission, position, inRadar, dist }) => ({
            id: mission.id,
            title: `${mission.title} (${dist ?? "?"} m)`,
            position,
            kind: "mission" as const,
            inRadar,
            onSelect: () => handleTryMission(mission, inRadar, dist),
          })),
      ]
    : [];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="ea-kicker">Radar de aventura</span>
          <h1 className="font-display mt-1 text-3xl font-black text-[#194b3c] sm:text-4xl">
            Ejercicios cerca de tu radar
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#75847b]">
            Muévete hacia los íconos de ejercicio. Solo podrás iniciar un reto
            cuando esté dentro del círculo de radar ({RADAR_RADIUS_METERS} m)
            alrededor de tu avatar.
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

      {radarNotice && (
        <div
          className="rounded-2xl border border-amber-300 bg-[#fff7e9] px-4 py-3 text-xs font-semibold text-[#75582f]"
          role="status"
        >
          {radarNotice}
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
                Mapa interactivo · Radar de {RADAR_RADIUS_METERS} m
              </h2>
              <p className="text-xs text-[#839087]">
                {center
                  ? `Tu posición: ${center.lat.toFixed(5)}, ${center.lng.toFixed(
                      5
                    )} · Usa + / - o pellizca para acercar o alejar.`
                  : "Activa tu ubicación para ver tu radar y los ejercicios cercanos."}
              </p>
            </div>
          </div>
          <span className="ea-tag">
            <Radar size={13} />
            {center ? "Radar activo" : "Sin GPS"}
          </span>
        </div>

        <MapCanvas
          center={center}
          pins={pins}
          avatarPosition={center}
          avatarSrc={avatarSrc}
          followUser={Boolean(center)}
          showRadar={Boolean(center)}
          radarRadiusMeters={RADAR_RADIUS_METERS}
          demoLabel="Mapa conceptual de aventura"
        />

        <div className="mt-3 rounded-2xl border border-[#e3eadc] bg-[#fafcf7] p-3">
          <p className="mb-2.5 text-xs font-bold text-[#194b3c]">
            Íconos de ejercicios (toca uno dentro del radar para empezar):
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {missionEntries.map(({ mission, index, dist, inRadar, done }) => (
              <div
                key={mission.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#dce8d2] bg-white px-3 py-2.5"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-extrabold text-[#194b3c]">
                    #{index + 1} · {mission.title}
                  </div>
                  <div className="text-[11px] text-[#75847b]">
                    {dist === null
                      ? "Activa el GPS para ver distancia"
                      : inRadar
                      ? `En radar (${dist} m) · Listo para hacer`
                      : `Fuera del radar (${dist} m) · Acércate`}
                    {done ? " · Completado hoy" : ""}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!inRadar}
                  onClick={() => handleTryMission(mission, inRadar, dist)}
                  className={`ea-button shrink-0 !px-2.5 !py-1.5 text-xs ${
                    inRadar
                      ? "ea-button-primary"
                      : "ea-button-soft cursor-not-allowed opacity-50"
                  }`}
                >
                  <Play size={13} /> {inRadar ? "Hacer" : "Lejos"}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <span className="ea-kicker">Actividades con cámara</span>
            <h2 className="font-display mt-1 text-2xl font-black text-[#194b3c]">
              Ejercicios disponibles
            </h2>
          </div>
          <span className="ea-tag">
            <Sparkles size={13} />
            {missions.length} ejercicios
          </span>
        </div>
        <MissionCards
          missions={missions}
          completedTitles={completedTitles}
          onStart={(mission) => {
            const found = missionEntries.find((m) => m.mission.id === mission.id);
            handleTryMission(mission, Boolean(found?.inRadar), found?.dist ?? null);
          }}
        />
      </section>

      <div className="rounded-2xl border border-[#dce8d2] bg-[#f0f5e9] px-4 py-3 text-xs leading-5 text-[#5f7466]">
        <Compass size={14} className="mr-1 inline text-[#21866b]" />
        Muévete con precaución en espacios abiertos y detente para realizar los
        ejercicios.
      </div>
    </div>
  );
}
