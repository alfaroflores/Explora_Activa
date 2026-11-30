import { useEffect, useRef, useState } from "react";
import type { RoutePoint } from "./geometry";

declare global {
  interface Window {
    google?: typeof google;
    __MANUS_CONFIG__?: {
      apiUrl?: string;
      apiBrowserKey?: string;
    };
  }
}

export type MapPin = {
  id: string;
  title: string;
  position: RoutePoint;
  kind?: "mission" | "start" | "finish";
};

type MapCanvasProps = {
  center?: RoutePoint | null;
  pins?: MapPin[];
  route?: RoutePoint[];
  avatarPosition?: RoutePoint | null;
  className?: string;
  demoLabel?: string;
};

let mapScriptPromise: Promise<void> | null = null;

function loadGoogleMaps() {
  if (window.google?.maps) return Promise.resolve();
  if (mapScriptPromise) return mapScriptPromise;

  const config = window.__MANUS_CONFIG__;
  if (!config?.apiUrl || !config.apiBrowserKey) {
    return Promise.reject(new Error("El servicio de mapas no está configurado."));
  }

  mapScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>("script[data-explora-maps]");
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("No se pudo cargar el mapa.")), { once: true });
      return;
    }
    const script = document.createElement("script");
    const base = config.apiUrl!.replace(/\/$/, "");
    const key = encodeURIComponent(config.apiBrowserKey!);
    script.dataset.exploraMaps = "true";
    script.async = true;
    script.src = `${base}/v1/maps/proxy/maps/api/js?key=${key}&v=weekly&libraries=marker,geometry`;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("No se pudo cargar el mapa."));
    document.head.appendChild(script);
  });
  return mapScriptPromise;
}

export default function MapCanvas({
  center,
  pins = [],
  route = [],
  avatarPosition,
  className = "",
  demoLabel = "Zona de demostración · sin ubicación personal",
}: MapCanvasProps) {
  const elementRef = useRef<HTMLDivElement>(null);
  const [mapError, setMapError] = useState(false);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const markerJson = JSON.stringify(pins);
  const routeJson = JSON.stringify(route);
  const centerLat = center?.lat;
  const centerLng = center?.lng;
  const avatarLat = avatarPosition?.lat;
  const avatarLng = avatarPosition?.lng;

  useEffect(() => {
    setMapError(false);
    if (!center || !elementRef.current) return;
    if (!window.__MANUS_CONFIG__?.apiUrl || !window.__MANUS_CONFIG__?.apiBrowserKey) {
      setMapError(true);
      return;
    }

    let cancelled = false;
    loadGoogleMaps()
      .then(() => {
        if (cancelled || !elementRef.current || !window.google?.maps) return;
        const maps = window.google.maps;
        const map = new maps.Map(elementRef.current, {
          center: { lat: centerLat!, lng: centerLng! },
          zoom: 16,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
          zoomControl: true,
          mapId: "DEMO_MAP_ID",
        });
        const parsedPins = JSON.parse(markerJson) as MapPin[];
        parsedPins.forEach((pin, index) => {
          new maps.Marker({
            map,
            position: pin.position,
            title: pin.title,
            label: { text: String(index + 1), color: "#fff", fontWeight: "700" },
            ...(pin.kind === "start" ? { icon: "https://maps.google.com/mapfiles/ms/icons/green-dot.png" } : {}),
            ...(pin.kind === "finish" ? { icon: "https://maps.google.com/mapfiles/ms/icons/red-dot.png" } : {}),
          });
        });
        const parsedRoute = JSON.parse(routeJson) as RoutePoint[];
        if (parsedRoute.length > 1) {
          new maps.Polyline({
            path: parsedRoute,
            geodesic: true,
            strokeColor: "#1b8a68",
            strokeOpacity: 0.95,
            strokeWeight: 5,
            map,
          });
          const bounds = new maps.LatLngBounds();
          parsedRoute.forEach((point) => bounds.extend(point));
          map.fitBounds(bounds, 56);
        }
        if (avatarLat !== undefined && avatarLng !== undefined) {
          new maps.Marker({
            map,
            position: { lat: avatarLat, lng: avatarLng },
            title: "Avatar recorriendo la ruta guardada",
            label: { text: "●", color: "#137b5a", fontSize: "22px" },
            zIndex: 1000,
          });
        }
      })
      .catch(() => {
        if (!cancelled) setMapError(true);
      });
    return () => {
      cancelled = true;
      if (elementRef.current) elementRef.current.innerHTML = "";
    };
  }, [centerLat, centerLng, markerJson, routeJson, avatarLat, avatarLng]);

  if (!center || mapError) {
    const activePin = pins.find((p) => p.id === selectedPinId) ?? pins[0] ?? null;
    const osmEmbedUrl = center
      ? `https://www.openstreetmap.org/export/embed.html?bbox=${(center.lng - 0.008).toFixed(5)}%2C${(center.lat - 0.006).toFixed(5)}%2C${(center.lng + 0.008).toFixed(5)}%2C${(center.lat + 0.006).toFixed(5)}&layer=mapnik&marker=${center.lat.toFixed(5)}%2C${center.lng.toFixed(5)}`
      : null;

    return (
      <div className={`space-y-2.5 ${className}`}>
        <div
          className="relative min-h-[250px] w-full overflow-hidden rounded-2xl border border-[#dce8d2] bg-[#eef5ea]"
          role="region"
          aria-label="Mapa de zona de ExploraActiva"
        >
          {osmEmbedUrl ? (
            <iframe
              title="Mapa de ubicación actual en OpenStreetMap"
              src={osmEmbedUrl}
              className="h-[260px] w-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          ) : (
            <div className="map-fallback min-h-[250px] w-full" role="img" aria-label="Mapa conceptual de zona de demostración">
              <span className="map-demo-label">{demoLabel}</span>
              <div className="map-path map-path-one" />
              <div className="map-path map-path-two" />
              <div className="map-path map-path-three" />
              <div className="map-water" />
              <span className="map-park-label">PARQUE</span>
              {pins.slice(0, 4).map((pin, index) => (
                <button
                  type="button"
                  key={pin.id}
                  onClick={() => setSelectedPinId(pin.id)}
                  className={`map-pin map-pin-${index + 1}`}
                  title={pin.title}
                >
                  {index + 1}
                </button>
              ))}
              {pins.length === 0 && <span className="map-pin map-pin-2">1</span>}
              <span className="map-compass">N ↑</span>
            </div>
          )}
        </div>

        {center && pins.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 px-1">
            {pins.slice(0, 4).map((pin, idx) => (
              <button
                key={pin.id}
                type="button"
                onClick={() => setSelectedPinId(pin.id)}
                className={`rounded-full px-2.5 py-1 text-xs font-bold transition ${
                  activePin?.id === pin.id
                    ? "bg-[#194b3c] text-white"
                    : "bg-[#f0f5e9] text-[#194b3c] hover:bg-[#e1ecd4]"
                }`}
              >
                {idx + 1}. {pin.title}
              </button>
            ))}
          </div>
        )}

        {activePin && (
          <div className="rounded-xl bg-[#f7faf3] px-3 py-2 text-xs text-[#53685b]">
            <strong className="text-[#194b3c]">{activePin.title}:</strong>{" "}
            {activePin.position.lat.toFixed(5)}, {activePin.position.lng.toFixed(5)}
          </div>
        )}
      </div>
    );
  }

  return <div ref={elementRef} className={`map-live ${className}`} aria-label="Mapa interactivo de ExploraActiva" />;
}
