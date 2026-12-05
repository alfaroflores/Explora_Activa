import { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, RotateCcw, X } from "lucide-react";

type CameraMode = "squats" | "pushups" | "jumping_jacks" | "dance" | string;

interface BodyBox {
  x: number; // 0..1 normalizado
  y: number; // 0..1 normalizado
  w: number; // 0..1 normalizado
  h: number; // 0..1 normalizado
  bodyCoveragePct: number; // porcentaje estimado del cuerpo visible en el cuadro
  validHalfBody: boolean;
}

export default function CameraCoach({
  initialMode = "squats",
  targetCount = 5,
  targetSeconds = 120,
  onComplete,
  onCancel,
}: {
  initialMode?: CameraMode;
  targetCount?: number;
  targetSeconds?: number;
  onComplete: () => void;
  onCancel: () => void;
}) {
  const rawMode = (initialMode || "squats").toLowerCase();
  const exerciseKind: "squats" | "pushups" | "jumping_jacks" | "dance" =
    rawMode.includes("jump") || rawMode.includes("estrella") || rawMode.includes("jack")
      ? "jumping_jacks"
      : rawMode.includes("pushup") || rawMode.includes("flexion")
      ? "pushups"
      : rawMode.includes("dance") || rawMode.includes("baile")
      ? "dance"
      : "squats";

  const isTimedOnly = exerciseKind === "dance" || !targetCount;
  const goalReps = targetCount && targetCount > 0 ? targetCount : 5;

  const exerciseTitle =
    exerciseKind === "pushups"
      ? "Flexiones exploradoras"
      : exerciseKind === "jumping_jacks"
      ? "Saltos estrella"
      : exerciseKind === "dance"
      ? "Baile con cámara"
      : "Sentadillas suaves";

  const [cameraActive, setCameraActive] = useState(false);
  const [startingCamera, setStartingCamera] = useState(false);
  const [reps, setReps] = useState(0);
  const [phaseLabel, setPhaseLabel] = useState("Listo");
  const [hasMotion, setHasMotion] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(targetSeconds);
  const [bodyBox, setBodyBox] = useState<BodyBox>({
    x: 0.25,
    y: 0.2,
    w: 0.5,
    h: 0.65,
    bodyCoveragePct: 0,
    validHalfBody: false,
  });
  const [statusMsg, setStatusMsg] = useState(
    "Asegúrate de que se vea más de la mitad de tu cuerpo dentro del cuadro de seguimiento (no solo la cabeza)."
  );

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const prevFrameRef = useRef<Uint8ClampedArray | null>(null);
  const smoothBoxRef = useRef({ x: 0.25, y: 0.2, w: 0.5, h: 0.65 });

  const stageRef = useRef<"rest" | "active">("rest");
  const stageStartTimeRef = useRef<number>(0);
  const peakMetricRef = useRef<number>(0);
  const valleyMetricRef = useRef<number>(999);
  const lastRepTimeRef = useRef<number>(0);
  const motionHoldUntilRef = useRef<number>(0);

  const completed = isTimedOnly ? secondsLeft <= 0 : reps >= goalReps;

  const resetCycle = () => {
    stageRef.current = "rest";
    stageStartTimeRef.current = 0;
    peakMetricRef.current = 0;
    valleyMetricRef.current = 999;
    lastRepTimeRef.current = 0;
    prevFrameRef.current = null;
    setPhaseLabel("Listo");
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setStartingCamera(false);
    setHasMotion(false);
    resetCycle();
  };

  const startCamera = async () => {
    if (cameraActive || startingCamera) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatusMsg("Este navegador no permite acceder a la cámara.");
      return;
    }

    setStartingCamera(true);
    setStatusMsg("Abriendo cámara…");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }

      resetCycle();
      setHasMotion(false);
      setCameraActive(true);
      setStartingCamera(false);
      setStatusMsg(
        "Cámara activa: el cuadro sigue tu cuerpo. Haz el movimiento completo con más de la mitad del cuerpo visible."
      );
    } catch {
      setStartingCamera(false);
      setStatusMsg("No se pudo abrir la cámara. Revisa los permisos del navegador.");
    }
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  useEffect(() => {
    if (!cameraActive || completed) return;

    const sampleCanvas = document.createElement("canvas");
    sampleCanvas.width = 64;
    sampleCanvas.height = 48;
    const sampleCtx = sampleCanvas.getContext("2d", { willReadFrequently: true });

    const drawOverlay = (
      box: { x: number; y: number; w: number; h: number },
      activeColor: string,
      validHalf: boolean
    ) => {
      const overlay = overlayCanvasRef.current;
      if (!overlay) return;
      const ctx = overlay.getContext("2d");
      if (!ctx) return;

      const cw = overlay.width;
      const ch = overlay.height;
      ctx.clearRect(0, 0, cw, ch);

      // En video espejado (-scale-x-100), invertimos X para alinear con la vista del usuario
      const rx = (1 - (box.x + box.w)) * cw;
      const ry = box.y * ch;
      const rw = box.w * cw;
      const rh = box.h * ch;

      ctx.save();
      ctx.strokeStyle = activeColor;
      ctx.lineWidth = 3;
      ctx.setLineDash(validHalf ? [] : [7, 5]);
      ctx.strokeRect(rx, ry, rw, rh);

      // Línea indicadora de "mitad corporal" dentro del cuadro de seguimiento
      const midY = ry + rh * 0.5;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(rx, midY);
      ctx.lineTo(rx + rw, midY);
      ctx.stroke();
      ctx.restore();
    };

    const interval = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || !sampleCtx || video.readyState < 2) return;

      const w = sampleCanvas.width;
      const h = sampleCanvas.height;
      sampleCtx.drawImage(video, 0, 0, w, h);
      const frame = sampleCtx.getImageData(0, 0, w, h).data;
      const prev = prevFrameRef.current;

      if (!prev) {
        prevFrameRef.current = new Uint8ClampedArray(frame);
        return;
      }

      const now = Date.now();
      let minX = w;
      let maxX = -1;
      let minY = h;
      let maxY = -1;
      let activePixels = 0;
      let weightedMotionSum = 0;
      let totalWeight = 0;

      for (let y = 0; y < h; y++) {
        const yRatio = y / h;
        // Se reduce el peso de la zona superior extrema (cabeza sola)
        const zoneWeight = yRatio < 0.22 ? 0.35 : 1.2;

        for (let x = 0; x < w; x++) {
          const idx = (y * w + x) * 4;
          const delta =
            (Math.abs(frame[idx] - prev[idx]) +
              Math.abs(frame[idx + 1] - prev[idx + 1]) +
              Math.abs(frame[idx + 2] - prev[idx + 2])) /
            3;

          weightedMotionSum += delta * zoneWeight;
          totalWeight += zoneWeight;

          if (delta > 14) {
            activePixels += 1;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      prevFrameRef.current = new Uint8ClampedArray(frame);

      const motionAvg = totalWeight > 0 ? weightedMotionSum / totalWeight : 0;
      const isMovingNow = motionAvg >= 6.2 && activePixels >= 28;

      if (isMovingNow) {
        motionHoldUntilRef.current = now + 400;
        setHasMotion(true);
      } else if (now > motionHoldUntilRef.current) {
        setHasMotion(false);
      }

      // Actualiza el cuadro que sigue al cuerpo si hay región activa suficiente
      let targetBox = smoothBoxRef.current;
      if (activePixels >= 24 && maxX > minX && maxY > minY) {
        const rawX = Math.max(0, minX / w - 0.04);
        const rawY = Math.max(0, minY / h - 0.04);
        const rawW = Math.min(1 - rawX, (maxX - minX + 1) / w + 0.08);
        const rawH = Math.min(1 - rawY, (maxY - minY + 1) / h + 0.08);

        targetBox = {
          x: targetBox.x * 0.72 + rawX * 0.28,
          y: targetBox.y * 0.72 + rawY * 0.28,
          w: targetBox.w * 0.72 + rawW * 0.28,
          h: targetBox.h * 0.72 + rawH * 0.28,
        };
        smoothBoxRef.current = targetBox;
      }

      // Estimación de cobertura corporal: requiere altura >= 0.42 y ancho >= 0.22 (más de media silueta/rango)
      const heightRatio = targetBox.h;
      const widthRatio = targetBox.w;
      const coveragePct = Math.min(
        100,
        Math.round(((heightRatio * 0.65 + widthRatio * 0.35) / 0.62) * 100)
      );
      const validHalfBody =
        activePixels >= 45 && heightRatio >= 0.42 && widthRatio >= 0.22;

      setBodyBox({
        ...targetBox,
        bodyCoveragePct: coveragePct,
        validHalfBody,
      });

      const strokeColor =
        cameraActive && (isMovingNow || now <= motionHoldUntilRef.current)
          ? "#10b981"
          : "#f43f5e";
      drawOverlay(targetBox, strokeColor, validHalfBody);

      if (isTimedOnly) return;

      // Bloquea conteo de repeticiones si no hay más de la mitad del cuerpo en el cuadro
      if (!validHalfBody) {
        if (isMovingNow) {
          setStatusMsg(
            "Se ve poca parte del cuerpo: aléjate un poco o encuadra más de la mitad de tu cuerpo."
          );
        }
        return;
      }

      // Métrica específica por tipo de ejercicio usando la posición/amplitud del cuadro corporal
      // Sentadilla y flexión: descenso del centro vertical (y + h * 0.5) y recuperación
      // Salto estrella: expansión del ancho/alto del cuadro y cierre posterior
      const centerY = targetBox.y + targetBox.h * 0.5;
      const starSpan = targetBox.w + targetBox.h;

      if (exerciseKind === "jumping_jacks") {
        if (stageRef.current === "rest") {
          peakMetricRef.current = Math.max(peakMetricRef.current, starSpan);
          if (starSpan >= 1.16) {
            stageRef.current = "active";
            stageStartTimeRef.current = now;
            valleyMetricRef.current = starSpan;
            setPhaseLabel("Estrella abierta");
            setStatusMsg("¡Abierto! Ahora junta y baja para cerrar el salto estrella.");
          }
        } else {
          valleyMetricRef.current = Math.min(valleyMetricRef.current, starSpan);
          const amplitude = peakMetricRef.current - valleyMetricRef.current;
          if (
            starSpan <= 1.03 &&
            amplitude >= 0.14 &&
            now - stageStartTimeRef.current >= 350 &&
            now - lastRepTimeRef.current >= 750
          ) {
            stageRef.current = "rest";
            peakMetricRef.current = starSpan;
            lastRepTimeRef.current = now;
            setPhaseLabel("Cerrado / Listo");
            setReps((prev) => {
              const next = prev + 1;
              setStatusMsg(`¡Salto estrella ${next} de ${goalReps} registrado!`);
              return next;
            });
          }
        }
      } else {
        // Sentadillas o Flexiones: requiere descenso vertical claro y subida real
        const minDrop = exerciseKind === "pushups" ? 0.08 : 0.095;
        if (stageRef.current === "rest") {
          valleyMetricRef.current = Math.min(valleyMetricRef.current, centerY);
          if (centerY >= 0.54 && motionAvg >= 9.5) {
            stageRef.current = "active";
            stageStartTimeRef.current = now;
            peakMetricRef.current = centerY;
            setPhaseLabel(exerciseKind === "pushups" ? "Flexión abajo" : "Sentadilla abajo");
            setStatusMsg(
              exerciseKind === "pushups"
                ? "Bajada detectada · empuja arriba para completar la flexión."
                : "Bajada detectada · sube extendiendo para completar la sentadilla."
            );
          }
        } else {
          peakMetricRef.current = Math.max(peakMetricRef.current, centerY);
          const verticalTravel = peakMetricRef.current - centerY;
          if (
            verticalTravel >= minDrop &&
            centerY <= 0.48 &&
            now - stageStartTimeRef.current >= 450 &&
            now - lastRepTimeRef.current >= 850
          ) {
            stageRef.current = "rest";
            valleyMetricRef.current = centerY;
            lastRepTimeRef.current = now;
            setPhaseLabel("Arriba / Listo");
            setReps((prev) => {
              const next = prev + 1;
              setStatusMsg(
                exerciseKind === "pushups"
                  ? `¡Flexión ${next} de ${goalReps} registrada!`
                  : `¡Sentadilla ${next} de ${goalReps} registrada!`
              );
              return next;
            });
          }
        }
      }
    }, 120);

    return () => window.clearInterval(interval);
  }, [cameraActive, completed, exerciseKind, goalReps, isTimedOnly]);

  useEffect(() => {
    if (!cameraActive || !isTimedOnly || completed) return;
    const timer = window.setInterval(() => {
      if (!hasMotion) return;
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cameraActive, isTimedOnly, completed, hasMotion]);

  const resetChallenge = () => {
    setReps(0);
    setSecondsLeft(targetSeconds);
    resetCycle();
    setStatusMsg("Contador reiniciado. ¡Vamos de nuevo!");
  };

  const frameIsGreen = cameraActive && hasMotion;

  return (
    <div className="space-y-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <span className="ea-kicker">Coach corporal con cámara</span>
          <h2 className="font-display mt-1 text-2xl font-black text-[#194b3c]">
            {exerciseTitle}
          </h2>
          <p className="mt-1 text-xs text-[#66786e]">{statusMsg}</p>
        </div>
        <button
          type="button"
          className="ea-button ea-button-soft !p-2"
          onClick={() => {
            stopCamera();
            onCancel();
          }}
          aria-label="Cerrar coach de cámara"
        >
          <X size={18} />
        </button>
      </header>

      <div
        className={`relative overflow-hidden rounded-2xl border-4 bg-slate-900 transition-all duration-200 ${
          frameIsGreen
            ? "border-emerald-500 ring-4 ring-emerald-500/30"
            : "border-rose-500 ring-4 ring-rose-500/30"
        }`}
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="h-60 w-full -scale-x-100 object-cover sm:h-72"
        />

        <canvas
          ref={overlayCanvasRef}
          width={640}
          height={480}
          className="pointer-events-none absolute inset-0 h-full w-full"
        />

        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-3 py-1 text-xs font-extrabold text-white shadow ${
              frameIsGreen ? "bg-emerald-600" : "bg-rose-600"
            }`}
          >
            {frameIsGreen ? "En movimiento" : "Sin movimiento"}
          </span>
          <span className="rounded-full bg-black/70 px-3 py-1 text-xs font-bold text-white">
            {phaseLabel}
          </span>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-bold text-white ${
              bodyBox.validHalfBody ? "bg-sky-600/90" : "bg-amber-600/90"
            }`}
          >
            Cuerpo: {bodyBox.bodyCoveragePct}%{" "}
            {bodyBox.validHalfBody ? "(>50% OK)" : "(encuadra más)"}
          </span>
        </div>

        <div className="absolute bottom-3 right-3 rounded-xl bg-white/95 px-3.5 py-1.5 font-display text-base font-black text-[#194b3c]">
          {isTimedOnly ? `${secondsLeft} s` : `${reps} / ${goalReps}`}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {!cameraActive ? (
          <button
            type="button"
            className="ea-button ea-button-primary flex-1"
            onClick={() => void startCamera()}
            disabled={startingCamera}
          >
            <Camera size={16} />
            {startingCamera ? "Abriendo cámara…" : "Iniciar cámara"}
          </button>
        ) : (
          <button
            type="button"
            className="ea-button ea-button-soft"
            onClick={stopCamera}
          >
            Detener cámara
          </button>
        )}

        <button
          type="button"
          className="ea-button ea-button-soft"
          onClick={resetChallenge}
        >
          <RotateCcw size={16} /> Reiniciar
        </button>

        {completed && (
          <button
            type="button"
            className="ea-button ea-button-primary flex-1"
            onClick={() => {
              stopCamera();
              onComplete();
            }}
          >
            <CheckCircle2 size={16} /> Guardar misión completada
          </button>
        )}
      </div>
    </div>
  );
}
