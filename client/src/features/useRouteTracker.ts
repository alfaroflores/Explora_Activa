import { useCallback, useEffect, useRef, useState } from "react";
import { distanceBetween, totalDistance, type RoutePoint } from "./geometry";

function isValidPoint(point: RoutePoint): boolean {
  return (
    typeof point.lat === "number" &&
    typeof point.lng === "number" &&
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lng) &&
    Math.abs(point.lat) <= 90 &&
    Math.abs(point.lng) <= 180
  );
}

export function useRouteTracker() {
  const [points, setPoints] = useState<RoutePoint[]>([]);
  const [seconds, setSeconds] = useState(0);
  const [isActive, setIsActive] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [gpsMessage, setGpsMessage] = useState("");
  const elapsedBase = useRef(0);
  const activeSince = useRef(0);
  const watchId = useRef<number | null>(null);
  const pointsRef = useRef<RoutePoint[]>([]);

  const clearWatch = useCallback(() => {
    if (watchId.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchId.current);
    }
    watchId.current = null;
  }, []);

  const addPoint = useCallback((point: RoutePoint) => {
    if (!isValidPoint(point)) return;
    setPoints((previous) => {
      if (previous.length === 0) {
        const initial = [point];
        pointsRef.current = initial;
        return initial;
      }
      const last = previous[previous.length - 1];
      const delta = distanceBetween(last, point);
      if (!Number.isFinite(delta) || delta < 2) {
        const updatedEnd = [...previous.slice(0, -1), point];
        pointsRef.current = updatedEnd;
        return updatedEnd;
      }
      const next = [...previous, point];
      pointsRef.current = next;
      return next;
    });
  }, []);

  const startWatch = useCallback(() => {
    if (!navigator.geolocation) {
      setGpsMessage("Este navegador no permite obtener ubicación GPS.");
      return;
    }
    setGpsMessage("Buscando señal GPS…");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        addPoint({ lat: position.coords.latitude, lng: position.coords.longitude });
        setGpsMessage("");
      },
      () => {
        // watchPosition continuará intentando
      },
      { enableHighAccuracy: true, maximumAge: 2_000, timeout: 10_000 }
    );

    watchId.current = navigator.geolocation.watchPosition(
      (position) => {
        addPoint({ lat: position.coords.latitude, lng: position.coords.longitude });
        setGpsMessage("");
      },
      (error) => {
        setGpsMessage(
          error.code === error.PERMISSION_DENIED
            ? "Ubicación denegada. Activa el permiso del navegador para registrar el recorrido."
            : "Esperando ubicación GPS. Mantén el teléfono en una zona con buena señal."
        );
      },
      { enableHighAccuracy: true, maximumAge: 1_000, timeout: 20_000 }
    );
  }, [addPoint]);

  const start = useCallback(() => {
    clearWatch();
    pointsRef.current = [];
    setPoints([]);
    setSeconds(0);
    elapsedBase.current = 0;
    activeSince.current = Date.now();
    setIsActive(true);
    setIsRunning(true);
    startWatch();
  }, [clearWatch, startWatch]);

  const pause = useCallback(() => {
    if (isRunning) {
      elapsedBase.current += Math.floor((Date.now() - activeSince.current) / 1_000);
      setSeconds(elapsedBase.current);
      setIsRunning(false);
      clearWatch();
    }
  }, [clearWatch, isRunning]);

  const resume = useCallback(() => {
    if (!isActive || isRunning) return;
    activeSince.current = Date.now();
    setIsRunning(true);
    startWatch();
  }, [isActive, isRunning, startWatch]);

  const finish = useCallback(() => {
    let finalSeconds = elapsedBase.current;
    if (isRunning) finalSeconds += Math.floor((Date.now() - activeSince.current) / 1_000);
    const safeSec = Number.isFinite(finalSeconds) && finalSeconds >= 0 ? finalSeconds : 0;
    const safeRoute = pointsRef.current.filter(isValidPoint);
    const computedMeters = totalDistance(safeRoute);
    const safeMeters = Number.isFinite(computedMeters) && computedMeters >= 0 ? computedMeters : 0;

    setSeconds(safeSec);
    setIsActive(false);
    setIsRunning(false);
    clearWatch();
    return { durationSeconds: safeSec, route: safeRoute, distanceMeters: safeMeters };
  }, [clearWatch, isRunning]);

  const reset = useCallback(() => {
    clearWatch();
    pointsRef.current = [];
    elapsedBase.current = 0;
    setPoints([]);
    setSeconds(0);
    setIsActive(false);
    setIsRunning(false);
    setGpsMessage("");
  }, [clearWatch]);

  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => {
      const nextSec = elapsedBase.current + Math.floor((Date.now() - activeSince.current) / 1_000);
      setSeconds(Number.isFinite(nextSec) && nextSec >= 0 ? nextSec : 0);
    }, 500);
    return () => window.clearInterval(timer);
  }, [isRunning]);

  useEffect(() => () => clearWatch(), [clearWatch]);

  const liveDistance = totalDistance(points);

  return {
    points,
    seconds,
    distanceMeters: Number.isFinite(liveDistance) && liveDistance >= 0 ? liveDistance : 0,
    isActive,
    isRunning,
    gpsMessage,
    start,
    pause,
    resume,
    finish,
    reset,
  };
}
