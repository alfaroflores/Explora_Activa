import { Compass, LocateFixed, MapPinned, Play, QrCode, ShieldCheck, Sparkles } from "lucide-react";
import MapCanvas, { type MapPin } from "./MapCanvas";
import MissionCards from "./MissionCards";
import { missionPosition, missions, type Mission } from "./missions";
import type { RoutePoint } from "./geometry";

export default function ExploreView({
  center,
  locationLoading,
  locationMessage,
  onLocate,
  completedTitles,
  onStartMission,
  onScanEvent,
}: {
  center: RoutePoint | null;
  locationLoading: boolean;
  locationMessage: string;
  onLocate: () => void;
  completedTitles: Set<string>;
  onStartMission: (mission: Mission) => void;
  onScanEvent: () => void;
}) {
  const pins: MapPin[] = center
    ? missions.map((mission, index) => ({
        id: mission.id,
        title: mission.title,
        position: missionPosition(center, index),
        kind: "mission",
      }))
    : [];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="ea-kicker">Exploración por ubicación</span>
          <h1 className="font-display mt-1 text-3xl font-black text-[#194b3c] sm:text-4xl">
            ¿Qué reto te queda cerca?
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#75847b]">
            Encuentra una zona, elige un movimiento y avanza a tu ritmo. Los puntos que ves son ejemplos para la beta, no estaciones instaladas.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="ea-button ea-button-soft" onClick={onScanEvent}>
            <QrCode size={17} /> Escanear evento
          </button>
          <button
            type="button"
            className="ea-button ea-button-primary"
            onClick={onLocate}
            disabled={locationLoading}
          >
            <LocateFixed size={17} />
            {locationLoading ? "Buscando…" : center ? "Actualizar ubicación" : "Usar mi ubicación"}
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
                {center ? "Misiones alrededor de ti" : "Zona de demostración"}
              </h2>
              <p className="text-xs text-[#839087]">
                {center
                  ? `Coordenadas actuales: ${center.lat.toFixed(5)}, ${center.lng.toFixed(5)}`
                  : "Sin coordenadas personales: activa GPS para buscar cerca."}
              </p>
            </div>
          </div>
          <span className="ea-tag">
            <Compass size={13} />
            {center ? "GPS activo" : "Vista de muestra"}
          </span>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-[#dce8d2] bg-[#eef5ea]">
          <MapCanvas
            center={center}
            pins={pins}
            demoLabel="Parque conceptual · no es una ubicación real"
            className="map-live min-h-[260px] w-full"
          />
        </div>

        {center && (
          <div className="mt-3 rounded-2xl border border-[#e3eadc] bg-[#fafcf7] p-3">
            <p className="mb-2.5 text-xs font-bold text-[#194b3c]">
              Puntos generados cerca de tu ubicación (toca uno para iniciar):
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {missions.slice(0, 4).map((mission, index) => {
                const pos = missionPosition(center, index);
                const done = completedTitles.has(mission.title);
                return (
                  <button
                    key={mission.id}
                    type="button"
                    onClick={() => onStartMission(mission)}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#dce8d2] bg-white px-3 py-2 text-left transition hover:border-[#21866b]"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold text-[#194b3c]">
                        {index + 1}. {mission.title}
                      </div>
                      <div className="text-[11px] text-[#75847b]">
                        {pos.lat.toFixed(4)}, {pos.lng.toFixed(4)} {done ? "· Completada hoy" : ""}
                      </div>
                    </div>
                    <span className="ea-button ea-button-primary shrink-0 !px-2.5 !py-1.5 text-xs">
                      <Play size={13} /> Ir
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2.5 text-xs text-[#829087]">
              Los marcadores son misiones de muestra creadas alrededor de tu ubicación, no lugares verificados. El GPS se solicitó desde tu navegador.
            </p>
          </div>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <span className="ea-kicker">Actividades para probar</span>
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
        Muévete en una zona pública, segura y conocida. No mires la pantalla al desplazarte; detente para usar la cámara o escanear códigos.
      </div>
    </div>
  );
}
