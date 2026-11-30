import { useEffect, useState } from "react";
import { CalendarDays, ChevronRight, Clock3, Footprints, Map, Play, Route as RouteIcon } from "lucide-react";
import MapCanvas, { type MapPin } from "./MapCanvas";
import { formatDistance, formatDuration, type RoutePoint } from "./geometry";
import type { ExploraActivity } from "./types";

function ReplayDialog({ activity, onClose }: { activity: ExploraActivity; onClose: () => void }) {
  const route = (activity.routeData ?? []) as RoutePoint[];
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    if (route.length < 2) return;
    const timer = window.setInterval(() => setProgress((value) => value >= route.length - 1 ? 0 : value + Math.max(1, Math.floor(route.length / 70))), 220);
    return () => window.clearInterval(timer);
  }, [route.length]);
  const pins: MapPin[] = route.length > 1 ? [{ id: "inicio", title: "Inicio", position: route[0], kind: "start" }, { id: "fin", title: "Final", position: route[route.length - 1], kind: "finish" }] : [];
  return <div className="ea-modal-backdrop" role="presentation" onClick={onClose}><section className="ea-modal" role="dialog" aria-modal="true" aria-labelledby="replay-title" onClick={(event) => event.stopPropagation()}>
    <div className="flex items-start justify-between gap-3"><div><span className="ea-kicker">Ruta privada</span><h2 id="replay-title" className="font-display mt-1 text-2xl font-black text-[#194b3c]">{activity.title}</h2></div><button className="ea-button ea-button-soft" type="button" onClick={onClose}>Cerrar</button></div>
    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3"><div className="ea-tag"><Footprints size={14}/>{formatDistance(activity.distanceMeters)}</div><div className="ea-tag"><Clock3 size={14}/>{formatDuration(activity.durationSeconds)}</div><div className="ea-tag"><Play size={14}/> Avatar en movimiento</div></div>
    <div className="ea-replay-map mt-4"><MapCanvas center={route[0] ?? null} route={route} pins={pins} avatarPosition={route[progress] ?? null} className="ea-replay-map" /></div>
    {route.length < 2 && <p className="mt-3 text-sm text-[#75847b]">Esta actividad no tiene suficientes puntos GPS guardados para dibujar una ruta.</p>}
    <div className="mt-4 flex items-center justify-between gap-3"><span className="text-xs text-[#75847b]">El recorrido solo está visible en tu cuenta.</span><button className="ea-button ea-button-soft" type="button" onClick={() => setProgress(0)}><Play size={15}/> Volver a reproducir</button></div>
  </section></div>;
}

export default function HistoryView({ activities }: { activities: ExploraActivity[] }) {
  const [selected, setSelected] = useState<ExploraActivity | null>(null);
  return <div className="space-y-5">
    <header><span className="ea-kicker">Tu historial</span><h1 className="font-display mt-1 text-3xl font-black text-[#194b3c]">Actividades guardadas</h1><p className="mt-2 text-sm text-[#75847b]">Tus rutas son privadas. Elige una para ver cómo el avatar recorre el mapa.</p></header>
    {activities.length === 0 ? <div className="ea-card p-8 text-center"><span className="ea-stat-icon mx-auto"><Map size={22}/></span><h2 className="font-display mt-3 text-xl font-black text-[#194b3c]">Tu primer recorrido aparecerá aquí</h2><p className="mt-2 text-sm text-[#75847b]">Completa un reto o guarda una ruta de Ruta Activa.</p></div> : <div className="grid gap-3">
      {activities.map((activity) => <article key={activity.id} className="ea-card flex flex-wrap items-center gap-4 p-4">
        <span className="ea-stat-icon"><RouteIcon size={20}/></span><div className="min-w-[9rem] flex-1"><div className="font-extrabold text-[#194b3c]">{activity.title}</div><div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#75847b]"><span className="inline-flex items-center gap-1"><CalendarDays size={13}/>{new Date(activity.createdAt).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" })}</span><span>{activity.activityType === "running" ? "Running" : activity.activityType === "walking" ? "Caminata" : "Misión"}</span></div></div>
        <div className="text-sm font-bold text-[#486253]">{formatDistance(activity.distanceMeters)} · {formatDuration(activity.durationSeconds)}</div><button className="ea-button ea-button-soft" type="button" onClick={() => setSelected(activity)}>Ver recorrido <ChevronRight size={15}/></button>
      </article>)}
    </div>}
    {selected && <ReplayDialog activity={selected} onClose={() => setSelected(null)} />}
  </div>;
}
