import { useMemo, useState } from "react";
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

// Zonas representativas de Trujillo para distribuir puntos aleatorios por toda la ciudad
const TRUJILLO_ZONES: { name: string; lat: number; lng: number }[] = [
  { name: "Plaza de Armas · Trujillo", lat: -8.1116, lng: -79.0287 },
  { name: "Óvalo Papal / Urb. Primavera", lat: -8.0972, lng: -79.0298 },
  { name: "Urb. El Golf · Víctor Larco", lat: -8.1325, lng: -79.0365 },
  { name: "Óvalo Larco · Trujillo", lat: -8.1288, lng: -79.0321 },
  { name: "Urb. San Andrés", lat: -8.1185, lng: -79.0195 },
  { name: "Urb. La Merced", lat: -8.1232, lng: -79.0248 },
  { name: "Av. España / Centro", lat: -8.1082, lng: -79.0338 },
  { name: "Huanchaco · Malecón", lat: -8.0794, lng: -79.1195 },
  { name: "Urb. California", lat: -8.0945, lng: -79.0412 },
  { name: "Moche · Campiña", lat: -8.1725, lng: -79.0092 },
];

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

function generateTrujilloRandomPoints(
  userCenter: RoutePoint | null,
  seed: number
): {
  id: string;
  title: string;
  position: RoutePoint;
  mission?: Mission;
  inRadar: boolean;
  dist: number | null;
}[] {
  const result: {
    id: string;
    title: string;
    position: RoutePoint;
    mission?: Mission;
    inRadar: boolean;
    dist: number | null;
  }[] = [];

  // 1) Misiones: algunas cerca de tu ubicación para poder probar el radar y otras repartidas en Trujillo
  missions.forEach((mission, index) => {
    let pos: RoutePoint;
    if (userCenter && index < 2) {
      pos = missionPosition(userCenter, index);
    } else {
      const zone = TRUJILLO_ZONES[(index + seed) % TRUJILLO_ZONES.length];
      const angle = ((index * 137 + seed * 43) % 360) * (Math.PI / 180);
      const offsetMeters = 180 + (((index * 97 + seed * 31) % 7) * 140);
      const dLat = (offsetMeters * Math.cos(angle)) / 111320;
      const dLng =
        (offsetMeters * Math.sin(angle)) /
        (111320 * Math.max(0.3, Math.cos((zone.lat * Math.PI) / 180)));
      pos = { lat: zone.lat + dLat, lng: zone.lng + dLng };
    }

    const dist = userCenter ? Math.round(distanceMeters(userCenter, pos)) : null;
    const inRadar = dist !== null ? dist <= RADAR_RADIUS_METERS : false;
    result.push({
      id: mission.id,
      title: mission.title,
      position: pos,
      mission,
      inRadar,
      dist,
    });
  });

  // 2) Puntos aleatorios extra distribuidos por todo Trujillo
  const extraCount = 14;
  for (let i = 0; i < extraCount; i++) {
    const zone = TRUJILLO_ZONES[(i * 3 + seed) % TRUJILLO_ZONES.length];
    const angle = ((i * 73 + seed * 89) % 360) * (Math.PI / 180);
    const radiusMeters = 120 + (((i * 151 + seed * 53) % 11) * 190);
    const dLat = (radiusMeters * Math.cos(angle)) / 111320;
    const dLng =
      (radiusMeters * Math.sin(angle)) /
      (111320 * Math.max(0.3, Math.cos((zone.lat * Math.PI) / 180)));
    const pos: RoutePoint = { lat: zone.lat + dLat, lng: zone.lng + dLng };
    const dist = userCenter ? Math.round(distanceMeters(userCenter, pos)) : null;
    const inRadar = dist !== null ? dist <= RADAR_RADIUS_METERS : false;
    const fallbackMission = missions[i % missions.length];

    result.push({
      id: `trujillo-pt-${i}`,
      title: `${zone.name} · ${fallbackMission.title}`,
      position: pos,
      mission: fallbackMission,
      inRadar,
      dist,
    });
  }

  return result;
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
  const [mapSeed, setMapSeed] = useState(1);

  const trujilloBaseCenter: RoutePoint = center ?? {
    lat: -8.1116,
    lng: -79.0287,
  };

  const generatedPoints = useMemo(
    () => generateTrujilloRandomPoints(center, mapSeed),
    [center?.lat, center?.lng, mapSeed]
  );

  const missionEntries = generatedPoints.slice(0, missions.length);

  const handleTryMission = (
    mission: Mission,
    inRadar: boolean,
    dist: number | null
  ) => {
    if (!center || dist === null) {
      setRadarNotice(
        "Activa el GPS para que tu radar mida la distancia a los puntos de Trujillo."
      );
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

  const pins: MapPin[] = [
    ...(center
      ? [
          {
            id: "user-radar-center",
            title: "Tu radar",
            position: center,
            kind: "user" as const,
            inRadar: true,
          },
        ]
      : []),
    ...generatedPoints.map((pt) => ({
      id: pt.id,
      title:
        pt.dist !== null ? `${pt.title} (${pt.dist} m)` : pt.title,
      position: pt.position,
      kind: "mission" as const,
      inRadar: pt.inRadar,
      onSelect: () => {
        if (pt.mission) {
          handleTryMission(pt.mission, pt.inRadar, pt.dist);
        }
      },
    })),
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="ea-kicker">Radar en Trujillo</span>
          <h1 className="font-display mt-1 text-3xl font-black text-[#194b3c] sm:text-4xl">
            Ejercicios y puntos en Trujillo
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#75847b]">
            Explora puntos distribuidos por Trujillo. Solo puedes iniciar un
            ejercicio cuando su ícono entra dentro de tu círculo de radar (
            {RADAR_RADIUS_METERS} m).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="ea-button ea-button-soft"
            onClick={() => setMapSeed((s) => s + 1)}
          >
            <Sparkles size={17} /> Nuevos puntos Trujillo
          </button>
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
                Mapa de Trujillo · Radar de {RADAR_RADIUS_METERS} m
              </h2>
              <p className="text-xs text-[#839087]">
                {center
                  ? `Tu GPS: ${center.lat.toFixed(5)}, ${center.lng.toFixed(
                      5
                    )} · ${generatedPoints.length} puntos activos en Trujillo.`
                  : "Mostrando puntos en Trujillo · Activa tu GPS para centrar tu radar."}
              </p>
            </div>
          </div>
          <span className="ea-tag">
            <Radar size={13} />
            {center ? "Radar activo" : "Trujillo"}
          </span>
        </div>

        <MapCanvas
          center={trujilloBaseCenter}
          pins={pins}
          avatarPosition={center ?? trujilloBaseCenter}
          avatarSrc={avatarSrc}
          followUser={Boolean(center)}
          showRadar={Boolean(center)}
          radarRadiusMeters={RADAR_RADIUS_METERS}
          demoLabel="Mapa de Trujillo"
        />

        <div className="mt-3 rounded-2xl border border-[#e3eadc] bg-[#fafcf7] p-3">
          <p className="mb-2.5 text-xs font-bold text-[#194b3c]">
            Ejercicios (toca uno dentro del radar para abrir las opciones e
            iniciar):
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {missionEntries.map(({ mission, id, dist, inRadar }, index) => {
              const done = completedTitles.has(mission.title);
              return (
                <div
                  key={`${id}-${index}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#dce8d2] bg-white px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-extrabold text-[#194b3c]">
                      #{index + 1} · {mission.title}
                    </div>
                    <div className="text-[11px] text-[#75847b]">
                      {dist === null
                        ? "Activa el GPS para medir distancia"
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
        Muévete con precaución por Trujillo y detente en un espacio seguro para
        realizar cada ejercicio.
      </div>
    </div>
  );
}
