import { useCallback, useEffect, useRef, useState } from "react";
import { distanceBetween, totalDistance, type RoutePoint } from "./geometry";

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
    setPoints((previous) => {
      const last = previous[previous.length - 1];
      if (last && distanceBetween(last, point) < 4) return previous;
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
    watchId.current = navigator.geolocation.watchPosition(
      (position) => {
        addPoint({ lat: position.coords.latitude, lng: position.coords.longitude });
        setGpsMessage("");
      },
      (error) => {
        setGpsMessage(
          error.code === error.PERMISSION_DENIED
            ? "Ubicación denegada. Activa el permiso del navegador para registrar el recorrido."
            : "Esperando ubicación GPS. Mantén el teléfono en una zona con buena señal.",
        );
      },
      { enableHighAccuracy: true, maximumAge: 1_000, timeout: 20_000 },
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
    setSeconds(finalSeconds);
    setIsActive(false);
    setIsRunning(false);
    clearWatch();
    return { durationSeconds: finalSeconds, route: pointsRef.current, distanceMeters: totalDistance(pointsRef.current) };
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
      setSeconds(elapsedBase.current + Math.floor((Date.now() - activeSince.current) / 1_000));
    }, 500);
    return () => window.clearInterval(timer);
  }, [isRunning]);

  useEffect(() => () => clearWatch(), [clearWatch]);

  return {
    points,
    seconds,
    distanceMeters: totalDistance(points),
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
