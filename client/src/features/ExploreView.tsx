import { useMemo, useState } from "react";
import {
  Compass,
  LocateFixed,
  MapPinned,
  QrCode,
  Radar,
  ShieldCheck,
} from "lucide-react";
import MapCanvas, { type MapPin } from "./MapCanvas";
import { missions, type Mission } from "./missions";
import type { RoutePoint } from "./geometry";

const RADAR_RADIUS_METERS = 120;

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
  { name: "Av. Larco · Víctor Larco", lat: -8.1372, lng: -79.0352 },
  { name: "Urb. Natasha Alta", lat: -8.0885, lng: -79.0254 },
];

// Edificios del campus UCV Trujillo (se generan 3 puntos aleatorios diarios en cada edificio)
const UCV_BUILDINGS: { building: string; lat: number; lng: number }[] = [
  { building: "UCV · Pabellón A", lat: -8.1259, lng: -79.0368 },
  { building: "UCV · Pabellón B", lat: -8.1264, lng: -79.0362 },
  { building: "UCV · Pabellón C", lat: -8.1269, lng: -79.0357 },
  { building: "UCV · Pabellón D", lat: -8.1274, lng: -79.0352 },
  { building: "UCV · Pabellón E", lat: -8.1279, lng: -79.0347 },
  { building: "UCV · Pabellón F", lat: -8.1284, lng: -79.0342 },
  { building: "UCV · Pabellón G", lat: -8.1289, lng: -79.0337 },
  { building: "UCV · Biblioteca Central", lat: -8.1267, lng: -79.0373 },
];

function getDailySeed(date = new Date()): number {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const key = `${year}-${month}-${day}`;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) % 1000003;
  }
  return hash || 1;
}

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

function offsetCoords(base: RoutePoint, meters: number, angleRad: number): RoutePoint {
  const dLat = (meters * Math.cos(angleRad)) / 111320;
  const dLng =
    (meters * Math.sin(angleRad)) /
    (111320 * Math.max(0.3, Math.cos((base.lat * Math.PI) / 180)));
  return {
    lat: base.lat + dLat,
    lng: base.lng + dLng,
  };
}

// Genera puntos fijos por día (no dependen de la posición actual del avatar)
function generateDailyTrujilloAndUcvPoints(dailySeed: number): {
  id: string;
  title: string;
  position: RoutePoint;
  mission: Mission;
}[] {
  const points: {
    id: string;
    title: string;
    position: RoutePoint;
    mission: Mission;
  }[] = [];

  // 1) Abundantes puntos aleatorios diarios en distintas zonas de Trujillo (28 puntos)
  const trujilloTotal = 28;
  for (let i = 0; i < trujilloTotal; i++) {
    const zone = TRUJILLO_ZONES[(i * 5 + dailySeed) % TRUJILLO_ZONES.length];
    const angle = ((i * 79 + dailySeed * 47) % 360) * (Math.PI / 180);
    const radiusMeters = 70 + (((i * 131 + dailySeed * 29) % 15) * 145);
    const mission = missions[(i + dailySeed) % missions.length];
    points.push({
      id: `trujillo-daily-${dailySeed}-${i}`,
      title: `${zone.name} · ${mission.title}`,
      position: offsetCoords({ lat: zone.lat, lng: zone.lng }, radiusMeters, angle),
      mission,
    });
  }

  // 2) Exactamente 3 puntos aleatorios diarios por cada edificio de la UCV
  UCV_BUILDINGS.forEach((bldg, bIdx) => {
    for (let p = 0; p < 3; p++) {
      const idx = bIdx * 3 + p;
      const angle = ((idx * 113 + dailySeed * 61) % 360) * (Math.PI / 180);
      const radiusMeters = 8 + (((idx * 37 + dailySeed * 17) % 7) * 3);
      const mission = missions[(idx + dailySeed) % missions.length];
      points.push({
        id: `ucv-bldg-${bldg.building}-${p}`,
        title: `${bldg.building} (#${p + 1}) · ${mission.title}`,
        position: offsetCoords({ lat: bldg.lat, lng: bldg.lng }, radiusMeters, angle),
        mission,
      });
    }
  });

  return points;
}

export default function ExploreView({
  center,
  locationLoading,
  locationMessage,
  onLocate,
  completedTitles: _completedTitles,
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
  const dailySeed = useMemo(() => getDailySeed(), []);

  // Los puntos se calculan solo con dailySeed para que no se muevan cuando caminas
  const dailyPoints = useMemo(
    () => generateDailyTrujilloAndUcvPoints(dailySeed),
    [dailySeed]
  );

  const mapCenter: RoutePoint = center ?? {
    lat: -8.1268,
    lng: -79.0355,
  };

  const evaluatedPoints = useMemo(
    () =>
      dailyPoints.map((pt) => {
        const dist = center ? Math.round(distanceMeters(center, pt.position)) : null;
        const inRadar = dist !== null ? dist <= RADAR_RADIUS_METERS : false;
        return { ...pt, dist, inRadar };
      }),
    [dailyPoints, center?.lat, center?.lng]
  );

  const handleMapPinClick = (
    mission: Mission,
    inRadar: boolean,
    dist: number | null
  ) => {
    if (!center || dist === null) {
      setRadarNotice(
        "Activa tu ubicación para que el radar detecte si estás dentro del rango de 120 m."
      );
      return;
    }
    if (!inRadar) {
      setRadarNotice(
        `"${mission.title}" está a ${dist} m de tu radar (${RADAR_RADIUS_METERS} m). Camina hacia el punto para que entre en tu radar.`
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
    ...evaluatedPoints.map((pt) => ({
      id: pt.id,
      title: pt.dist !== null ? `${pt.title} (${pt.dist} m)` : pt.title,
      position: pt.position,
      kind: "mission" as const,
      inRadar: pt.inRadar,
      onSelect: () => handleMapPinClick(pt.mission, pt.inRadar, pt.dist),
    })),
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="ea-kicker">Radar en Trujillo y UCV</span>
          <h1 className="font-display mt-1 text-3xl font-black text-[#194b3c] sm:text-4xl">
            Explora en Trujillo
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#75847b]">
            Los puntos aparecen fijos durante el día y cambian automáticamente
            cada día en distintos lugares de Trujillo y con 3 puntos por
            edificio en la UCV. Solo tu avatar se mueve al caminar.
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
                Mapa de Trujillo y UCV · Radar de {RADAR_RADIUS_METERS} m
              </h2>
              <p className="text-xs text-[#839087]">
                {center
                  ? `Tu GPS: ${center.lat.toFixed(5)}, ${center.lng.toFixed(
                      5
                    )} · ${evaluatedPoints.length} puntos fijos hoy (incluye 3 por edificio UCV).`
                  : `${evaluatedPoints.length} puntos fijos hoy en Trujillo y UCV · Activa tu GPS para mover tu avatar.`}
              </p>
            </div>
          </div>
          <span className="ea-tag">
            <Radar size={13} />
            {center ? "Radar activo" : "Trujillo y UCV"}
          </span>
        </div>

        <MapCanvas
          center={mapCenter}
          pins={pins}
          avatarPosition={center}
          avatarSrc={avatarSrc}
          followUser={Boolean(center)}
          showRadar={Boolean(center)}
          radarRadiusMeters={RADAR_RADIUS_METERS}
          demoLabel="Mapa de Trujillo y UCV"
        />
      </section>

      <div className="rounded-2xl border border-[#dce8d2] bg-[#f0f5e9] px-4 py-3 text-xs leading-5 text-[#5f7466]">
        <Compass size={14} className="mr-1 inline text-[#21866b]" />
        Camina hacia los puntos para llevarlos a tu radar y toca el ícono para
        abrir el ejercicio.
      </div>
    </div>
  );
}
