import { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, RotateCcw, X } from "lucide-react";

type CameraMode = "squats" | "pushups" | "jumping_jacks" | "dance" | string;

export default function CameraCoach({
  initialMode = "pushups",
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
  const mode = (initialMode || "pushups").toLowerCase();
  const isPushups = mode.includes("pushup") || mode.includes("flexion");
  const isTimedOnly = mode.includes("dance") || mode.includes("baile") || !targetCount;
  const goalReps = targetCount && targetCount > 0 ? targetCount : 5;

  const [cameraActive, setCameraActive] = useState(false);
  const [startingCamera, setStartingCamera] = useState(false);
  const [reps, setReps] = useState(0);
  const [phaseState, setPhaseState] = useState<"arriba" | "bajando">("arriba");
  const [hasMotion, setHasMotion] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(targetSeconds);
  const [statusMsg, setStatusMsg] = useState(
    isPushups
      ? "Ubica todo tu torso y brazos en cámara (no solo la cabeza) para contar flexiones reales."
      : "Pulsa Iniciar cámara para comenzar la detección de movimiento."
  );

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const prevFrameRef = useRef<Uint8ClampedArray | null>(null);
  const downPhaseRef = useRef(false);
  const downStartTimeRef = useRef<number | null>(null);
  const downSamplesRef = useRef(0);
  const upSamplesRef = useRef(0);
  const motionHoldUntilRef = useRef(0);
  const lastRepTimeRef = useRef(0);

  const completed = isTimedOnly ? secondsLeft <= 0 : reps >= goalReps;

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setStartingCamera(false);
    setHasMotion(false);
    downPhaseRef.current = false;
    downStartTimeRef.current = null;
    downSamplesRef.current = 0;
    upSamplesRef.current = 0;
  };

  const startCamera = async () => {
    if (cameraActive || startingCamera) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatusMsg("Este navegador no permite acceder a la cámara.");
      return;
    }
    setStartingCamera(true);
    setStatusMsg("Solicitando acceso a la cámara…");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      prevFrameRef.current = null;
      downPhaseRef.current = false;
      downStartTimeRef.current = null;
      downSamplesRef.current = 0;
      upSamplesRef.current = 0;
      setHasMotion(false);
      setPhaseState("arriba");
      setCameraActive(true);
      setStartingCamera(false);
      setStatusMsg(
        isPushups
          ? "Cámara lista: baja el cuerpo completo en posición de flexión y sube para contar."
          : "Cámara activa: realiza el movimiento completo del cuerpo para sumar repeticiones."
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

  // Análisis de movimiento corporal evitando falsos conteos por agachar solo la cabeza
  useEffect(() => {
    if (!cameraActive || completed) return;

    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 48;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    const interval = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || !ctx || video.readyState < 2) return;

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const prev = prevFrameRef.current;

      if (!prev) {
        prevFrameRef.current = new Uint8ClampedArray(data);
        return;
      }

      // Se prioriza zona media/baja del encuadre y se reduce el peso de la zona superior (cabeza)
      let bodyDiffSum = 0;
      let bodyWeightSum = 0;

      for (let y = 0; y < canvas.height; y++) {
        const yRatio = y / canvas.height;
        const zoneWeight =
          yRatio < 0.28
            ? 0.25 // Parte superior (cabeza): bajo peso para evitar conteos por cabeceo
            : yRatio < 0.65
            ? 1.25 // Torso / brazos
            : 1.45; // Parte inferior / apoyo

        for (let x = 0; x < canvas.width; x++) {
          const idx = (y * canvas.width + x) * 4;
          const channelDelta =
            (Math.abs(data[idx] - prev[idx]) +
              Math.abs(data[idx + 1] - prev[idx + 1]) +
              Math.abs(data[idx + 2] - prev[idx + 2])) /
            3;

          if (channelDelta > 10) {
            bodyDiffSum += channelDelta * zoneWeight;
          }
          bodyWeightSum += zoneWeight;
        }
      }

      prevFrameRef.current = new Uint8ClampedArray(data);

      const now = Date.now();
      const motionScore = bodyWeightSum > 0 ? bodyDiffSum / bodyWeightSum : 0;
      const activeThreshold = isPushups ? 6.5 : 7.0;

      if (motionScore >= activeThreshold) {
        motionHoldUntilRef.current = now + 450;
        setHasMotion(true);
      } else if (now > motionHoldUntilRef.current) {
        setHasMotion(false);
      }

      // Umbrales exigentes para requerir un desplazamiento corporal real y sostenido
      const downTriggerScore = isPushups ? 11.5 : 12.0;
      const upTriggerScore = isPushups ? 5.2 : 5.5;
      const minDownDurationMs = 550;
      const minCooldownMs = 950;

      if (!downPhaseRef.current) {
        if (motionScore >= downTriggerScore) {
          downSamplesRef.current += 1;
          if (downStartTimeRef.current === null) {
            downStartTimeRef.current = now;
          }
          if (downSamplesRef.current >= 3) {
            downPhaseRef.current = true;
            upSamplesRef.current = 0;
            setPhaseState("bajando");
            setStatusMsg(
              isPushups
                ? "Bajada corporal detectada… impulsa hacia arriba para completar."
                : "Fase de esfuerzo detectada… regresa a la posición inicial."
            );
          }
        } else {
          downSamplesRef.current = Math.max(0, downSamplesRef.current - 1);
          if (downSamplesRef.current === 0) {
            downStartTimeRef.current = null;
          }
        }
      } else {
        if (motionScore <= upTriggerScore) {
          upSamplesRef.current += 1;
          const elapsedDown =
            downStartTimeRef.current !== null ? now - downStartTimeRef.current : 0;

          if (
            upSamplesRef.current >= 3 &&
            elapsedDown >= minDownDurationMs &&
            now - lastRepTimeRef.current >= minCooldownMs
          ) {
            downPhaseRef.current = false;
            downStartTimeRef.current = null;
            downSamplesRef.current = 0;
            upSamplesRef.current = 0;
            lastRepTimeRef.current = now;
            setPhaseState("arriba");
            setReps((prevCount) => {
              const next = prevCount + 1;
              setStatusMsg(
                isPushups
                  ? `¡Flexión ${next} de ${goalReps} registrada!`
                  : `¡Repetición ${next} de ${goalReps} registrada!`
              );
              return next;
            });
          }
        } else {
          upSamplesRef.current = 0;
        }
      }
    }, 120);

    return () => window.clearInterval(interval);
  }, [cameraActive, completed, isPushups, goalReps]);

  // En modos por tiempo (como baile), el contador avanza solo cuando hay movimiento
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
    downPhaseRef.current = false;
    downStartTimeRef.current = null;
    downSamplesRef.current = 0;
    upSamplesRef.current = 0;
    setPhaseState("arriba");
    setStatusMsg("Contador reiniciado. ¡Vamos de nuevo!");
  };

  const frameIsGreen = cameraActive && hasMotion;

  return (
    <div className="space-y-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <span className="ea-kicker">Coach de movimiento con cámara</span>
          <h2 className="font-display mt-1 text-2xl font-black text-[#194b3c]">
            {isPushups ? "Flexiones exploradoras" : "Reto con cámara"}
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

        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-3 py-1 text-xs font-extrabold text-white shadow ${
              frameIsGreen ? "bg-emerald-600" : "bg-rose-600"
            }`}
          >
            {frameIsGreen ? "En movimiento / Ejecutando" : "Sin movimiento"}
          </span>
          <span className="rounded-full bg-black/65 px-3 py-1 text-xs font-bold text-white">
            Fase: {phaseState === "bajando" ? "Bajada" : "Arriba"}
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
