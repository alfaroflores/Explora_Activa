import { useEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus, Crosshair } from "lucide-react";
import type { RoutePoint } from "./geometry";
import { resolveAvatarSrc } from "./AvatarSetup";

declare global {
  interface Window {
    google?: typeof google;
    L?: any;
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
  inRadar?: boolean;
  onSelect?: () => void;
};

type MapCanvasProps = {
  center?: RoutePoint | null;
  pins?: MapPin[];
  route?: RoutePoint[];
  avatarPosition?: RoutePoint | null;
  avatarSrc?: string;
  followUser?: boolean;
  radarRadiusMeters?: number;
  showRadar?: boolean;
  className?: string;
  demoLabel?: string;
};

let leafletPromise: Promise<any> | null = null;

function loadLeaflet(): Promise<any> {
  if (window.L) return Promise.resolve(window.L);
  if (leafletPromise) return leafletPromise;

  leafletPromise = new Promise((resolve, reject) => {
    if (!document.querySelector('link[data-explora-leaflet="css"]')) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.dataset.exploraLeaflet = "css";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(link);
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[data-explora-leaflet="js"]'
    );
    if (existingScript) {
      existingScript.addEventListener("load", () => resolve(window.L), { once: true });
      existingScript.addEventListener("error", () => reject(new Error("Leaflet error")), {
        once: true,
      });
      return;
    }

    const script = document.createElement("script");
    script.dataset.exploraLeaflet = "js";
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.async = true;
    script.onload = () => {
      if (window.L) resolve(window.L);
      else reject(new Error("Leaflet no disponible"));
    };
    script.onerror = () => reject(new Error("No se pudo cargar Leaflet"));
    document.head.appendChild(script);
  });

  return leafletPromise;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function projectUniformPoint(
  point: RoutePoint,
  box: {
    halfSpanLat: number;
    halfSpanLng: number;
    midLat: number;
    midLng: number;
  },
  zoomScale = 1
) {
  const spanLat = (box.halfSpanLat * 2) / zoomScale;
  const spanLng = (box.halfSpanLng * 2) / zoomScale;
  const normX = (point.lng - (box.midLng - spanLng / 2)) / spanLng;
  const normY = 1 - (point.lat - (box.midLat - spanLat / 2)) / spanLat;
  return {
    x: normX * 76 + 12,
    y: normY * 76 + 12,
  };
}

export default function MapCanvas({
  center,
  pins = [],
  route = [],
  avatarPosition,
  avatarSrc,
  followUser = false,
  radarRadiusMeters = 120,
  showRadar = false,
  className = "",
  demoLabel = "Zona de demostración · sin ubicación personal",
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const leafletMapRef = useRef<any>(null);
  const leafletLayerGroupRef = useRef<any>(null);
  const hasFittedRouteRef = useRef(false);

  const [useFallbackCanvas, setUseFallbackCanvas] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);

  const activeAvatarUrl = avatarSrc || resolveAvatarSrc("explorer1");

  const anchorPoint = useMemo<RoutePoint | null>(() => {
    if (center && Number.isFinite(center.lat) && Number.isFinite(center.lng)) {
      return center;
    }
    if (route.length > 0) return route[0];
    if (
      avatarPosition &&
      Number.isFinite(avatarPosition.lat) &&
      Number.isFinite(avatarPosition.lng)
    ) {
      return avatarPosition;
    }
    return null;
  }, [
    center?.lat,
    center?.lng,
    route.length,
    avatarPosition?.lat,
    avatarPosition?.lng,
  ]);

  const liveFocusPoint = useMemo<RoutePoint | null>(() => {
    if (
      avatarPosition &&
      Number.isFinite(avatarPosition.lat) &&
      Number.isFinite(avatarPosition.lng)
    ) {
      return avatarPosition;
    }
    return anchorPoint;
  }, [
    avatarPosition?.lat,
    avatarPosition?.lng,
    anchorPoint?.lat,
    anchorPoint?.lng,
  ]);

  const pinsSignature = useMemo(
    () =>
      pins
        .map(
          (p) =>
            `${p.id}:${p.kind ?? ""}:${p.inRadar ? "1" : "0"}:${p.position.lat.toFixed(5)},${p.position.lng.toFixed(5)}`
        )
        .join("|"),
    [pins]
  );

  const routeSignature = useMemo(
    () => route.map((pt) => `${pt.lat.toFixed(5)},${pt.lng.toFixed(5)}`).join(";"),
    [route]
  );

  useEffect(() => {
    if (useFallbackCanvas || !anchorPoint || !containerRef.current) return;

    let cancelled = false;
    loadLeaflet()
      .then((L) => {
        if (cancelled || !containerRef.current || !L) return;

        if (!leafletMapRef.current) {
          leafletMapRef.current = L.map(containerRef.current, {
            center: [anchorPoint.lat, anchorPoint.lng],
            zoom: 16,
            minZoom: 12,
            maxZoom: 19,
            zoomControl: true,
          });

          L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: "&copy; OpenStreetMap",
            maxZoom: 19,
          }).addTo(leafletMapRef.current);

          leafletLayerGroupRef.current = L.layerGroup().addTo(leafletMapRef.current);
        }

        const map = leafletMapRef.current;
        const group = leafletLayerGroupRef.current;
        group.clearLayers();

        if (route.length > 1) {
          L.polyline(
            route.map((pt) => [pt.lat, pt.lng]),
            {
              color: "#2563eb",
              weight: 5,
              opacity: 0.9,
            }
          ).addTo(group);

          if (!followUser && !hasFittedRouteRef.current) {
            const bounds = L.latLngBounds(route.map((pt) => [pt.lat, pt.lng]));
            map.fitBounds(bounds, { padding: [36, 36] });
            hasFittedRouteRef.current = true;
          }
        } else if (!hasFittedRouteRef.current) {
          map.setView([anchorPoint.lat, anchorPoint.lng], 16);
          hasFittedRouteRef.current = true;
        }

        const avatarPt = liveFocusPoint ?? anchorPoint;
        if (showRadar && avatarPt) {
          L.circle([avatarPt.lat, avatarPt.lng], {
            radius: radarRadiusMeters,
            color: "#15803d",
            weight: 2,
            dashArray: "6 6",
            fillColor: "#22c55e",
            fillOpacity: 0.14,
          }).addTo(group);
        }

        pins.forEach((pin, idx) => {
          if (pin.kind === "user") return;
          const isMission = pin.kind === "mission";
          const insideRadar = Boolean(pin.inRadar);

          const iconHtml = isMission
            ? `<div style="display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:9999px;font-weight:800;font-size:13px;border:2.5px solid #ffffff;box-shadow:0 4px 10px rgba(0,0,0,.22);background:${
                insideRadar ? "#16a34a" : "#64748b"
              };color:#ffffff;cursor:pointer;">${idx}</div>`
            : `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;font-weight:800;font-size:11px;border:2px solid #ffffff;background:${
                pin.kind === "start" ? "#059669" : "#dc2626"
              };color:#ffffff;">${pin.kind === "start" ? "A" : "B"}</div>`;

          const marker = L.marker([pin.position.lat, pin.position.lng], {
            icon: L.divIcon({
              html: iconHtml,
              className: "",
              iconSize: isMission ? [36, 36] : [28, 28],
              iconAnchor: isMission ? [18, 18] : [14, 14],
            }),
            title: pin.title,
          });

          marker.on("click", () => {
            setSelectedPinId(pin.id);
            pin.onSelect?.();
          });

          marker.bindPopup(
            `<strong>${escapeHtml(pin.title)}</strong><br/>${
              isMission
                ? insideRadar
                  ? "Dentro de tu radar · toca para iniciar"
                  : `Fuera de tu radar (${radarRadiusMeters} m) · acércate`
                : ""
            }`
          );

          marker.addTo(group);
        });

        if (avatarPt) {
          const avatarHtml = `<div style="position:relative;width:44px;height:44px;border-radius:9999px;border:3px solid #2563eb;background:#ffffff;overflow:hidden;box-shadow:0 6px 14px rgba(37,99,235,.35);"><img src="${escapeHtml(
            activeAvatarUrl
          )}" alt="Tu avatar" style="width:100%;height:100%;object-fit:cover;" /></div>`;

          L.marker([avatarPt.lat, avatarPt.lng], {
            zIndexOffset: 1000,
            icon: L.divIcon({
              html: avatarHtml,
              className: "",
              iconSize: [44, 44],
              iconAnchor: [22, 22],
            }),
            title: "Tu ubicación",
          }).addTo(group);
        }

        if (followUser && avatarPt) {
          map.panTo([avatarPt.lat, avatarPt.lng], { animate: true });
        }

        setTimeout(() => {
          map.invalidateSize();
        }, 120);
      })
      .catch(() => {
        if (!cancelled) setUseFallbackCanvas(true);
      });

    return () => {
      cancelled = true;
    };
  }, [
    useFallbackCanvas,
    anchorPoint?.lat,
    anchorPoint?.lng,
    liveFocusPoint?.lat,
    liveFocusPoint?.lng,
    pinsSignature,
    routeSignature,
    followUser,
    radarRadiusMeters,
    showRadar,
    activeAvatarUrl,
  ]);

  const fallbackBox = useMemo(() => {
    const pts: RoutePoint[] =
      route.length > 0
        ? route
        : [...pins.map((p) => p.position), ...(anchorPoint ? [anchorPoint] : [])];
    if (pts.length === 0) return null;

    let minLat = pts[0].lat;
    let maxLat = pts[0].lat;
    let minLng = pts[0].lng;
    let maxLng = pts[0].lng;

    for (const pt of pts) {
      if (pt.lat < minLat) minLat = pt.lat;
      if (pt.lat > maxLat) maxLat = pt.lat;
      if (pt.lng < minLng) minLng = pt.lng;
      if (pt.lng > maxLng) maxLng = pt.lng;
    }

    const midLat = (minLat + maxLat) / 2;
    const midLng = (minLng + maxLng) / 2;
    const cosLat = Math.max(0.2, Math.cos((midLat * Math.PI) / 180));
    const halfSpanMeters = Math.max(
      ((maxLat - minLat) * 111320) / 2,
      ((maxLng - minLng) * 111320 * cosLat) / 2,
      radarRadiusMeters * 1.4,
      90
    );

    return {
      midLat,
      midLng,
      halfSpanLat: halfSpanMeters / 111320,
      halfSpanLng: halfSpanMeters / (111320 * cosLat),
    };
  }, [routeSignature, pinsSignature, anchorPoint?.lat, anchorPoint?.lng, radarRadiusMeters]);

  const activePin = pins.find((p) => p.id === selectedPinId) ?? null;

  if (!useFallbackCanvas && anchorPoint) {
    return (
      <div className={`space-y-2 ${className}`}>
        <div
          ref={containerRef}
          className="h-[290px] w-full overflow-hidden rounded-2xl border border-[#dce8d2] bg-[#eef5ea]"
          role="region"
          aria-label="Mapa interactivo con zoom"
        />
        {activePin && (
          <div className="rounded-xl bg-[#f7faf3] px-3 py-2 text-xs text-[#53685b]">
            <strong className="text-[#194b3c]">{activePin.title}</strong>
            {activePin.kind === "mission" && (
              <span>
                {" "}
                — {activePin.inRadar ? "Dentro de tu radar" : "Fuera de tu radar"}
              </span>
            )}
          </div>
        )}
      </div>
    );
  }

  const avatarPt = liveFocusPoint ?? anchorPoint;
  const projectedAvatar =
    fallbackBox && avatarPt ? projectUniformPoint(avatarPt, fallbackBox, zoomScale) : null;
  const projectedRoute =
    fallbackBox && route.length > 0
      ? route.map((pt) => projectUniformPoint(pt, fallbackBox, zoomScale))
      : [];

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="relative h-[290px] w-full overflow-hidden rounded-2xl border border-[#dce8d2] bg-[#eef5ea]">
        <div className="absolute right-3 top-3 z-30 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => setZoomScale((z) => Math.min(2.4, Number((z + 0.25).toFixed(2))))}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#d6ddd0] bg-white text-[#194b3c] shadow"
            aria-label="Acercar mapa"
          >
            <Plus size={16} />
          </button>
          <button
            type="button"
            onClick={() => setZoomScale((z) => Math.max(0.65, Number((z - 0.25).toFixed(2))))}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#d6ddd0] bg-white text-[#194b3c] shadow"
            aria-label="Alejar mapa"
          >
            <Minus size={16} />
          </button>
          <button
            type="button"
            onClick={() => setZoomScale(1)}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#d6ddd0] bg-white text-[#194b3c] shadow"
            aria-label="Centrar zoom"
          >
            <Crosshair size={15} />
          </button>
        </div>

        <span className="map-demo-label">{demoLabel}</span>

        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 z-10 h-full w-full"
          aria-hidden="true"
        >
          {projectedRoute.length > 1 && (
            <polyline
              fill="none"
              stroke="#2563eb"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={projectedRoute.map((p) => `${p.x},${p.y}`).join(" ")}
            />
          )}
          {showRadar && projectedAvatar && (
            <circle
              cx={projectedAvatar.x}
              cy={projectedAvatar.y}
              r={Math.min(34, 18 * zoomScale)}
              fill="rgba(34, 197, 94, 0.14)"
              stroke="#15803d"
              strokeWidth="0.9"
              strokeDasharray="2.5 2.5"
            />
          )}
        </svg>

        {fallbackBox &&
          pins
            .filter((p) => p.kind !== "user")
            .map((pin, idx) => {
              const pt = projectUniformPoint(pin.position, fallbackBox, zoomScale);
              const inside = Boolean(pin.inRadar);
              return (
                <button
                  key={pin.id}
                  type="button"
                  onClick={() => {
                    setSelectedPinId(pin.id);
                    pin.onSelect?.();
                  }}
                  style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
                  className={`z-20 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-xs font-extrabold text-white shadow ${
                    inside ? "bg-green-600" : "bg-slate-500"
                  }`}
                  title={pin.title}
                >
                  {idx}
                </button>
              );
            })}

        {projectedAvatar && (
          <div
            style={{ left: `${projectedAvatar.x}%`, top: `${projectedAvatar.y}%` }}
            className="pointer-events-none z-20 -translate-x-1/2 -translate-y-1/2"
          >
            <img
              src={activeAvatarUrl}
              alt="Tu avatar"
              className="h-10 w-10 rounded-full border-2 border-blue-600 bg-white object-cover shadow-md"
            />
          </div>
        )}
      </div>
    </div>
  );
}
