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
  const [secondsLeft, setSecondsLeft] = useState(targetSeconds);
  const [statusMsg, setStatusMsg] = useState(
    isPushups
      ? "Coloca el teléfono de lado o frente a tu zona de flexiones y pulsa Iniciar cámara."
      : "Pulsa Iniciar cámara para comenzar la detección de movimiento."
  );

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const prevFrameRef = useRef<Uint8ClampedArray | null>(null);
  const baselineEnergyRef = useRef<number | null>(null);
  const downPhaseRef = useRef(false);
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
      baselineEnergyRef.current = null;
      downPhaseRef.current = false;
      setCameraActive(true);
      setStartingCamera(false);
      setStatusMsg(
        isPushups
          ? "Cámara lista: baja el pecho hacia el suelo y sube para contar cada flexión."
          : "Cámara activa: realiza el movimiento completo para sumar repeticiones."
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

  // Análisis de movimiento cuadro a cuadro para contar flexiones y repeticiones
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

      // Energía de movimiento ponderada (mayor peso al centro/cuerpo)
      let weightedDiff = 0;
      let totalWeight = 0;

      for (let y = 0; y < canvas.height; y++) {
        const yNorm = y / canvas.height;
        const centerFactor = yNorm > 0.25 && yNorm < 0.9 ? 1.35 : 0.7;
        for (let x = 0; x < canvas.width; x++) {
          const idx = (y * canvas.width + x) * 4;
          const d =
            (Math.abs(data[idx] - prev[idx]) +
              Math.abs(data[idx + 1] - prev[idx + 1]) +
              Math.abs(data[idx + 2] - prev[idx + 2])) /
            3;
          weightedDiff += d * centerFactor;
          totalWeight += centerFactor;
        }
      }

      prevFrameRef.current = new Uint8ClampedArray(data);
      const motionScore = totalWeight > 0 ? weightedDiff / totalWeight : 0;

      if (baselineEnergyRef.current === null) {
        baselineEnergyRef.current = motionScore;
      } else {
        baselineEnergyRef.current = baselineEnergyRef.current * 0.85 + motionScore * 0.15;
      }

      const now = Date.now();
      const downThreshold = isPushups ? 7.5 : 8.5;
      const upThreshold = isPushups ? 3.8 : 4.2;

      if (!downPhaseRef.current && motionScore >= downThreshold) {
        downPhaseRef.current = true;
        setPhaseState("bajando");
        setStatusMsg(isPushups ? "Bajando… ahora impulsa hacia arriba" : "Movimiento detectado… completa la repetición");
      } else if (
        downPhaseRef.current &&
        motionScore <= upThreshold &&
        now - lastRepTimeRef.current > 550
      ) {
        downPhaseRef.current = false;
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
    }, 120);

    return () => window.clearInterval(interval);
  }, [cameraActive, completed, isPushups, goalReps]);

  useEffect(() => {
    if (!cameraActive || !isTimedOnly || completed) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cameraActive, isTimedOnly, completed]);

  const resetChallenge = () => {
    setReps(0);
    setSecondsLeft(targetSeconds);
    downPhaseRef.current = false;
    setPhaseState("arriba");
    setStatusMsg("Contador reiniciado. ¡Vamos de nuevo!");
  };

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

      <div className="relative overflow-hidden rounded-2xl border border-[#dce8d2] bg-slate-900">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="h-60 w-full -scale-x-100 object-cover sm:h-72"
        />
        <div className="absolute left-3 top-3 rounded-full bg-black/65 px-3 py-1 text-xs font-bold text-white">
          Fase: {phaseState === "bajando" ? "Bajada / Esfuerzo" : "Subida / Listo"}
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
