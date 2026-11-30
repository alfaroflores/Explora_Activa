import { useEffect, useRef, useState } from "react";
import type { RoutePoint } from "./geometry";

declare global {
  interface Window {
    google?: typeof google;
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
  const markerJson = JSON.stringify(pins);
  const routeJson = JSON.stringify(route);
  const centerLat = center?.lat;
  const centerLng = center?.lng;
  const avatarLat = avatarPosition?.lat;
  const avatarLng = avatarPosition?.lng;

  useEffect(() => {
    setMapError(false);
    if (!center || !elementRef.current) return;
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
    return (
      <div className={`map-fallback ${className}`} role="img" aria-label="Mapa conceptual de zona de demostración">
        <span className="map-demo-label">{mapError ? "Mapa no disponible · vista de ejemplo" : demoLabel}</span>
        <div className="map-path map-path-one" />
        <div className="map-path map-path-two" />
        <div className="map-path map-path-three" />
        <div className="map-water" />
        <span className="map-park-label">PARQUE</span>
        {pins.slice(0, 4).map((pin, index) => (
          <span className={`map-pin map-pin-${index + 1}`} key={pin.id} title={pin.title}>
            {index + 1}
          </span>
        ))}
        {pins.length === 0 && <span className="map-pin map-pin-2">1</span>}
        <span className="map-compass">N ↑</span>
      </div>
    );
  }

  return <div ref={elementRef} className={`map-live ${className}`} aria-label="Mapa interactivo de ExploraActiva" />;
}
