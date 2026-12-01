import { useEffect, useMemo, useRef, useState } from "react";
import type { RoutePoint } from "./geometry";
import { resolveAvatarSrc } from "./AvatarSetup";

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
  kind?: "mission" | "start" | "finish" | "user";
};

type MapCanvasProps = {
  center?: RoutePoint | null;
  pins?: MapPin[];
  route?: RoutePoint[];
  avatarPosition?: RoutePoint | null;
  avatarSrc?: string;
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

function projectPoint(point: RoutePoint, bounds: { minLat: number; maxLat: number; minLng: number; maxLng: number }) {
  const latSpan = Math.max(bounds.maxLat - bounds.minLat, 0.0004);
  const lngSpan = Math.max(bounds.maxLng - bounds.minLng, 0.0004);
  const x = ((point.lng - bounds.minLng) / lngSpan) * 76 + 12;
  const y = (1 - (point.lat - bounds.minLat) / latSpan) * 76 + 12;
  return {
    x: Math.min(92, Math.max(8, x)),
    y: Math.min(92, Math.max(8, y)),
  };
}

export default function MapCanvas({
  center,
  pins = [],
  route = [],
  avatarPosition,
  avatarSrc,
  className = "",
  demoLabel = "Zona de demostración · sin ubicación personal",
}: MapCanvasProps) {
  const elementRef = useRef<HTMLDivElement>(null);
  const googleMapRef = useRef<google.maps.Map | null>(null);
  const googleMarkersRef = useRef<google.maps.Marker[]>([]);
  const googlePolylineRef = useRef<google.maps.Polyline | null>(null);
  const googleAvatarMarkerRef = useRef<google.maps.Marker | null>(null);
  const hasFittedBoundsRef = useRef(false);

  const [useFallbackMap, setUseFallbackMap] = useState(
    () => !window.__MANUS_CONFIG__?.apiUrl || !window.__MANUS_CONFIG__?.apiBrowserKey
  );
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);

  const activeAvatarUrl = avatarSrc || resolveAvatarSrc("explorer1");
  const focusPoint = avatarPosition ?? center ?? route[route.length - 1] ?? route[0] ?? null;

  useEffect(() => {
    if (useFallbackMap || !focusPoint || !elementRef.current) return;

    let cancelled = false;
    loadGoogleMaps()
      .then(() => {
        if (cancelled || !elementRef.current || !window.google?.maps) return;
        const maps = window.google.maps;

        if (!googleMapRef.current) {
          googleMapRef.current = new maps.Map(elementRef.current, {
            center: { lat: focusPoint.lat, lng: focusPoint.lng },
            zoom: 16,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: true,
            zoomControl: true,
          });
        } else {
          googleMapRef.current.panTo({ lat: focusPoint.lat, lng: focusPoint.lng });
        }

        const map = googleMapRef.current;

        googleMarkersRef.current.forEach((m) => m.setMap(null));
        googleMarkersRef.current = pins.map((pin, index) => {
          const isUser = pin.kind === "user";
          return new maps.Marker({
            map,
            position: pin.position,
            title: pin.title,
            zIndex: isUser ? 900 : 100 + index,
            ...(isUser
              ? {
                  icon: {
                    path: maps.SymbolPath.CIRCLE,
                    scale: 9,
                    fillColor: "#2563eb",
                    fillOpacity: 1,
                    strokeColor: "#ffffff",
                    strokeWeight: 3,
                  },
                }
              : {
                  label: { text: String(index + 1), color: "#fff", fontWeight: "700" },
                  ...(pin.kind === "start" ? { icon: "https://maps.google.com/mapfiles/ms/icons/green-dot.png" } : {}),
                  ...(pin.kind === "finish" ? { icon: "https://maps.google.com/mapfiles/ms/icons/red-dot.png" } : {}),
                }),
          });
        });

        if (route.length > 1) {
          if (!googlePolylineRef.current) {
            googlePolylineRef.current = new maps.Polyline({
              path: route,
              geodesic: true,
              strokeColor: "#2563eb",
              strokeOpacity: 0.9,
              strokeWeight: 5,
              map,
            });
          } else {
            googlePolylineRef.current.setPath(route);
            googlePolylineRef.current.setMap(map);
          }
          if (!hasFittedBoundsRef.current) {
            const bounds = new maps.LatLngBounds();
            route.forEach((point) => bounds.extend(point));
            map.fitBounds(bounds, 48);
            hasFittedBoundsRef.current = true;
          }
        } else if (googlePolylineRef.current) {
          googlePolylineRef.current.setMap(null);
        }

        const avatarPos = avatarPosition ?? focusPoint;
        if (avatarPos) {
          if (!googleAvatarMarkerRef.current) {
            googleAvatarMarkerRef.current = new maps.Marker({
              map,
              position: avatarPos,
              title: "Tu avatar",
              zIndex: 1100,
              icon: {
                url: activeAvatarUrl,
                scaledSize: new maps.Size(38, 38),
                anchor: new maps.Point(19, 19),
              },
            });
          } else {
            googleAvatarMarkerRef.current.setPosition(avatarPos);
            googleAvatarMarkerRef.current.setIcon({
              url: activeAvatarUrl,
              scaledSize: new maps.Size(38, 38),
              anchor: new maps.Point(19, 19),
            });
            googleAvatarMarkerRef.current.setMap(map);
          }
        }
      })
      .catch(() => {
        if (!cancelled) setUseFallbackMap(true);
      });

    return () => {
      cancelled = true;
    };
  }, [useFallbackMap, focusPoint?.lat, focusPoint?.lng, pins, route, avatarPosition?.lat, avatarPosition?.lng, activeAvatarUrl]);

  const fallbackGeometry = useMemo(() => {
    const allPoints: RoutePoint[] = [
      ...route,
      ...pins.map((p) => p.position),
      ...(avatarPosition ? [avatarPosition] : []),
      ...(center ? [center] : []),
    ];
    if (allPoints.length === 0) return null;

    let minLat = allPoints[0].lat;
    let maxLat = allPoints[0].lat;
    let minLng = allPoints[0].lng;
    let maxLng = allPoints[0].lng;

    for (const pt of allPoints) {
      if (pt.lat < minLat) minLat = pt.lat;
      if (pt.lat > maxLat) maxLat = pt.lat;
      if (pt.lng < minLng) minLng = pt.lng;
      if (pt.lng > maxLng) maxLng = pt.lng;
    }

    const padLat = Math.max((maxLat - minLat) * 0.18, 0.0004);
    const padLng = Math.max((maxLng - minLng) * 0.18, 0.0004);
    const box = {
      minLat: minLat - padLat,
      maxLat: maxLat + padLat,
      minLng: minLng - padLng,
      maxLng: maxLng + padLng,
    };

    const projectedRoute = route.map((pt) => projectPoint(pt, box));
    const projectedAvatar = avatarPosition
      ? projectPoint(avatarPosition, box)
      : center
      ? projectPoint(center, box)
      : null;

    return { box, projectedRoute, projectedAvatar };
  }, [route, pins, avatarPosition, center]);

  if (useFallbackMap) {
    const activePin = pins.find((p) => p.id === selectedPinId) ?? pins[0] ?? null;
    const osmEmbedUrl = focusPoint
      ? `https://www.openstreetmap.org/export/embed.html?bbox=${(focusPoint.lng - 0.006).toFixed(5)}%2C${(
          focusPoint.lat - 0.0045
        ).toFixed(5)}%2C${(focusPoint.lng + 0.006).toFixed(5)}%2C${(focusPoint.lat + 0.0045).toFixed(
          5
        )}&layer=mapnik&marker=${focusPoint.lat.toFixed(5)}%2C${focusPoint.lng.toFixed(5)}`
      : null;

    return (
      <div className={`space-y-2.5 ${className}`}>
        <div
          className="relative h-[260px] w-full overflow-hidden rounded-2xl border border-[#dce8d2] bg-[#eef5ea]"
          role="region"
          aria-label="Mapa de zona de ExploraActiva"
        >
          {osmEmbedUrl ? (
            <iframe
              title="Mapa de ubicación actual en OpenStreetMap"
              src={osmEmbedUrl}
              className="h-full w-full border-0"
              loading="eager"
              referrerPolicy="no-referrer-when-downgrade"
            />
          ) : (
            <div
              className="map-fallback relative h-full w-full"
              role="img"
              aria-label="Mapa conceptual de zona de demostración"
            >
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

          {fallbackGeometry && (
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 z-10 h-full w-full"
              aria-hidden="true"
            >
              {fallbackGeometry.projectedRoute.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={fallbackGeometry.projectedRoute.map((p) => `${p.x},${p.y}`).join(" ")}
                />
              )}
              {fallbackGeometry.projectedAvatar && (
                <>
                  <circle
                    cx={fallbackGeometry.projectedAvatar.x}
                    cy={fallbackGeometry.projectedAvatar.y}
                    r="3.6"
                    fill="rgba(37, 99, 235, 0.25)"
                  />
                  <circle
                    cx={fallbackGeometry.projectedAvatar.x}
                    cy={fallbackGeometry.projectedAvatar.y}
                    r="1.9"
                    fill="#2563eb"
                    stroke="#ffffff"
                    strokeWidth="0.7"
                  />
                </>
              )}
            </svg>
          )}

          {fallbackGeometry?.projectedAvatar && (
            <div
              className="pointer-events-none z-20 -translate-x-1/2 -translate-y-1/2 transition-all duration-200"
              style={{
                position: "absolute",
                left: `${fallbackGeometry.projectedAvatar.x}%`,
                top: `${fallbackGeometry.projectedAvatar.y}%`,
              }}
              title="Tu avatar"
            >
              <div className="relative flex items-center justify-center">
                <span className="absolute h-10 w-10 animate-ping rounded-full bg-blue-500/30" />
                <img
                  src={activeAvatarUrl}
                  alt="Tu avatar en el mapa"
                  className="relative h-9 w-9 rounded-full border-2 border-blue-600 bg-white object-cover shadow-md"
                />
              </div>
            </div>
          )}
        </div>

        {pins.length > 0 && (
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

  return (
    <div
      ref={elementRef}
      className={`map-live min-h-[260px] w-full ${className}`}
      aria-label="Mapa interactivo de ExploraActiva"
    />
  );
}
