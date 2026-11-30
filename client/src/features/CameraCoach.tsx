import { useEffect, useRef, useState } from "react";
import { FilesetResolver, PoseLandmarker, type NormalizedLandmark } from "@mediapipe/tasks-vision";
import type { CameraChallenge } from "./missions";

export type CameraCoachProps = {
  onComplete: () => void;
  onCancel: () => void;
  initialMode?: CameraChallenge;
  targetCount?: number;
  targetSeconds?: number;
};

type Mode = CameraChallenge;
type Phase = "idle" | "loading" | "active" | "error" | "complete";

const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm";
const VISIBILITY_THRESHOLD = 0.5;
const SQUAT_DOWN_ANGLE = 125;
const SQUAT_UP_ANGLE = 155;

function jointAngle(a: NormalizedLandmark, b: NormalizedLandmark, c: NormalizedLandmark) {
  const first = { x: a.x - b.x, y: a.y - b.y };
  const second = { x: c.x - b.x, y: c.y - b.y };
  const denominator = Math.hypot(first.x, first.y) * Math.hypot(second.x, second.y);
  if (!denominator) return 180;
  const cosine = Math.max(-1, Math.min(1, (first.x * second.x + first.y * second.y) / denominator));
  return Math.acos(cosine) * (180 / Math.PI);
}

function visibleAt(landmarks: NormalizedLandmark[], indexes: number[]) {
  return indexes.every((index) => (landmarks[index]?.visibility ?? 0) >= VISIBILITY_THRESHOLD);
}

function isBalancePose(landmarks: NormalizedLandmark[]) {
  const required = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
  if (!visibleAt(landmarks, required)) return false;
  const leftArmOut =
    Math.abs(landmarks[15].x - landmarks[11].x) > 0.14 &&
    Math.abs(landmarks[15].y - landmarks[11].y) < 0.18;
  const rightArmOut =
    Math.abs(landmarks[16].x - landmarks[12].x) > 0.14 &&
    Math.abs(landmarks[16].y - landmarks[12].y) < 0.18;
  const leftArmStraight = jointAngle(landmarks[11], landmarks[13], landmarks[15]) > 145;
  const rightArmStraight = jointAngle(landmarks[12], landmarks[14], landmarks[16]) > 145;
  const leftFootRaised = landmarks[27].y < landmarks[25].y - 0.035;
  const rightFootRaised = landmarks[28].y < landmarks[26].y - 0.035;
  return (
    leftArmOut &&
    rightArmOut &&
    leftArmStraight &&
    rightArmStraight &&
    leftFootRaised !== rightFootRaised
  );
}

function pushupElbowAngle(landmarks: NormalizedLandmark[]) {
  const sides = [
    { shoulder: 11, elbow: 13, wrist: 15, hip: 23, ankle: 27 },
    { shoulder: 12, elbow: 14, wrist: 16, hip: 24, ankle: 28 },
  ];
  for (const side of sides) {
    if (!visibleAt(landmarks, [side.shoulder, side.elbow, side.wrist, side.hip, side.ankle])) continue;
    const bodyLine = jointAngle(landmarks[side.shoulder], landmarks[side.hip], landmarks[side.ankle]);
    if (bodyLine >= 135) return jointAngle(landmarks[side.shoulder], landmarks[side.elbow], landmarks[side.wrist]);
  }
  return null;
}

function isJumpingJackOpen(landmarks: NormalizedLandmark[]) {
  if (!visibleAt(landmarks, [11, 12, 15, 16, 23, 24, 27, 28])) return false;
  const hipWidth = Math.abs(landmarks[23].x - landmarks[24].x);
  const ankleWidth = Math.abs(landmarks[27].x - landmarks[28].x);
  const armsRaised = landmarks[15].y < landmarks[11].y - 0.05 && landmarks[16].y < landmarks[12].y - 0.05;
  return hipWidth > 0 && ankleWidth > hipWidth * 1.3 && armsRaised;
}

function isJumpingJackClosed(landmarks: NormalizedLandmark[]) {
  if (!visibleAt(landmarks, [11, 12, 15, 16, 23, 24, 27, 28])) return false;
  const hipWidth = Math.abs(landmarks[23].x - landmarks[24].x);
  const ankleWidth = Math.abs(landmarks[27].x - landmarks[28].x);
  const armsLowered = landmarks[15].y > landmarks[11].y + 0.03 && landmarks[16].y > landmarks[12].y + 0.03;
  return hipWidth > 0 && ankleWidth < hipWidth * 1.5 && armsLowered;
}

export default function CameraCoach({
  onComplete,
  onCancel,
  initialMode = "squats",
  targetCount,
  targetSeconds,
}: CameraCoachProps) {
  const mode: Mode = initialMode;
  const repetitionGoal = targetCount ?? (mode === "jumps" ? 8 : 5);
  const balanceGoalSeconds = targetSeconds ?? 5;
  const exerciseName =
    mode === "squats" ? "Sentadillas" : mode === "pushups" ? "Flexiones" : "Saltos estrella";
  const instructions =
    mode === "balance"
      ? `Levanta un pie y extiende los brazos a los lados durante ${balanceGoalSeconds} segundos.`
      : mode === "squats"
      ? `Completa ${repetitionGoal} sentadillas cómodas. La cámara cuenta cada bajada y subida.`
      : mode === "pushups"
      ? `Completa ${repetitionGoal} flexiones controladas. Coloca el teléfono a un lado para ver todo tu cuerpo.`
      : `Completa ${repetitionGoal} saltos estrella. Abre y cierra brazos y piernas en un espacio despejado.`;

  const [phase, setPhase] = useState<Phase>("idle");
  const [status, setStatus] = useState("La cámara permanece apagada hasta que pulses “Iniciar cámara”.");
  const [count, setCount] = useState(0);
  const [balanceSeconds, setBalanceSeconds] = useState(0);
  const [isDoingExercise, setIsDoingExercise] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const frameRef = useRef<number | null>(null);
  const squatDownRef = useRef(false);
  const pushupDownRef = useRef(false);
  const jumpingJackOpenRef = useRef(false);
  const countRef = useRef(0);
  const balanceAccumulatedMsRef = useRef(0);
  const balanceLastFrameRef = useRef<number | null>(null);
  const activePulseTimeoutRef = useRef<number | null>(null);
  const completedRef = useRef(false);
  const sessionRef = useRef(0);
  const callbacksRef = useRef({ onComplete, onCancel });

  const pulseExerciseGreen = (durationMs = 950) => {
    setIsDoingExercise(true);
    if (activePulseTimeoutRef.current !== null) {
      window.clearTimeout(activePulseTimeoutRef.current);
    }
    activePulseTimeoutRef.current = window.setTimeout(() => {
      setIsDoingExercise(false);
    }, durationMs);
  };

  useEffect(() => {
    callbacksRef.current = { onComplete, onCancel };
  }, [onComplete, onCancel]);

  useEffect(
    () => () => {
      sessionRef.current += 1;
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      if (activePulseTimeoutRef.current !== null) window.clearTimeout(activePulseTimeoutRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      landmarkerRef.current?.close();
      landmarkerRef.current = null;
    },
    []
  );

  const stopCamera = () => {
    sessionRef.current += 1;
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    if (activePulseTimeoutRef.current !== null) window.clearTimeout(activePulseTimeoutRef.current);
    setIsDoingExercise(false);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    landmarkerRef.current?.close();
    landmarkerRef.current = null;
  };

  const finish = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    stopCamera();
    setPhase("complete");
    callbacksRef.current.onComplete();
  };

  const startCamera = async () => {
    const sessionId = ++sessionRef.current;
    setPhase("loading");
    setStatus("Solicitando acceso a la cámara y preparando la detección…");
    setCount(0);
    countRef.current = 0;
    setBalanceSeconds(0);
    balanceAccumulatedMsRef.current = 0;
    balanceLastFrameRef.current = null;
    setIsDoingExercise(false);
    squatDownRef.current = false;
    pushupDownRef.current = false;
    jumpingJackOpenRef.current = false;
    completedRef.current = false;

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Este navegador no ofrece acceso a la cámara.");
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: false,
      });
      if (sessionId !== sessionRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) throw new Error("No se pudo preparar la vista de cámara.");
      video.srcObject = stream;
      await video.play();
      if (sessionId !== sessionRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const vision = await FilesetResolver.forVisionTasks(WASM_URL);
      if (sessionId !== sessionRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const landmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
        runningMode: "VIDEO",
        numPoses: 1,
      });
      if (sessionId !== sessionRef.current) {
        landmarker.close();
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      landmarkerRef.current = landmarker;
      setPhase("active");
      setStatus(instructions);

      const detect = () => {
        if (sessionId !== sessionRef.current) return;
        const activeVideo = videoRef.current;
        const activeLandmarker = landmarkerRef.current;
        if (!activeVideo || !activeLandmarker || activeVideo.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
          frameRef.current = requestAnimationFrame(detect);
          return;
        }
        try {
          const now = performance.now();
          const landmarks = activeLandmarker.detectForVideo(activeVideo, now).landmarks?.[0];
          if (!landmarks) {
            balanceLastFrameRef.current = null;
            setIsDoingExercise(false);
            setStatus("No detecto ejercicio activo. Coloca tu cuerpo dentro del recuadro.");
          } else if (mode === "squats") {
            const visible = visibleAt(landmarks, [23, 24, 25, 26, 27, 28]);
            if (!visible) {
              setIsDoingExercise(false);
              setStatus("Ajusta la cámara para ver caderas, rodillas y tobillos.");
            } else {
              const kneeAngle =
                (jointAngle(landmarks[23], landmarks[25], landmarks[27]) +
                  jointAngle(landmarks[24], landmarks[26], landmarks[28])) /
                2;
              if (kneeAngle < SQUAT_DOWN_ANGLE) {
                squatDownRef.current = true;
                pulseExerciseGreen(950);
              }
              if (squatDownRef.current && kneeAngle > SQUAT_UP_ANGLE) {
                squatDownRef.current = false;
                countRef.current += 1;
                setCount(countRef.current);
                pulseExerciseGreen(950);
                if (countRef.current >= repetitionGoal) finish();
              }
              setStatus(
                squatDownRef.current
                  ? "Bajada detectada: vuelve a subir para contar."
                  : `Realiza una sentadilla cómoda · meta: ${repetitionGoal}.`
              );
            }
          } else if (mode === "balance") {
            if (isBalancePose(landmarks)) {
              if (balanceLastFrameRef.current !== null) {
                balanceAccumulatedMsRef.current += Math.min(250, now - balanceLastFrameRef.current);
              }
              balanceLastFrameRef.current = now;
              const elapsed = Math.floor(balanceAccumulatedMsRef.current / 1000);
              setBalanceSeconds(elapsed);
              setIsDoingExercise(true);
              setStatus("¡Ejercicio en curso! Mantén la postura.");
              if (balanceAccumulatedMsRef.current >= balanceGoalSeconds * 1000) finish();
            } else {
              balanceLastFrameRef.current = null;
              setIsDoingExercise(false);
              setBalanceSeconds(Math.floor(balanceAccumulatedMsRef.current / 1000));
              setStatus("Sin ejercicio activo. Mantén brazos extendidos y un pie elevado.");
            }
          } else if (mode === "pushups") {
            const elbowAngle = pushupElbowAngle(landmarks);
            if (elbowAngle === null) {
              setIsDoingExercise(false);
              setStatus("Muestra el cuerpo de lado alineando hombros, caderas y tobillos.");
            } else {
              if (elbowAngle < 105) {
                pushupDownRef.current = true;
                pulseExerciseGreen(950);
              }
              if (pushupDownRef.current && elbowAngle > 150) {
                pushupDownRef.current = false;
                countRef.current += 1;
                setCount(countRef.current);
                pulseExerciseGreen(950);
                if (countRef.current >= repetitionGoal) finish();
              }
              setStatus(
                pushupDownRef.current
                  ? "Flexión detectada: vuelve a subir para contar."
                  : `Realiza las flexiones controladas · meta: ${repetitionGoal}.`
              );
            }
          } else {
            const open = isJumpingJackOpen(landmarks);
            const closed = isJumpingJackClosed(landmarks);
            if (open) {
              jumpingJackOpenRef.current = true;
              pulseExerciseGreen(950);
              setStatus("Posición abierta detectada: cierra brazos y piernas para contar.");
            } else if (closed && jumpingJackOpenRef.current) {
              jumpingJackOpenRef.current = false;
              countRef.current += 1;
              setCount(countRef.current);
              pulseExerciseGreen(950);
              if (countRef.current >= repetitionGoal) finish();
              setStatus(`Salto contado · meta: ${repetitionGoal}.`);
            } else if (!closed) {
              setStatus("Abre y cierra brazos y piernas dentro del recuadro.");
            }
          }
        } catch {
          setPhase("error");
          setIsDoingExercise(false);
          setStatus("La detección dejó de funcionar. Detén la cámara y vuelve a intentarlo.");
          stopCamera();
          return;
        }
        if (!completedRef.current) frameRef.current = requestAnimationFrame(detect);
      };
      frameRef.current = requestAnimationFrame(detect);
    } catch (error) {
      if (sessionId !== sessionRef.current) return;
      stopCamera();
      setPhase("error");
      const detail = error instanceof Error ? error.message : "No se pudo iniciar la cámara.";
      setStatus(`${detail} Revisa los permisos e inténtalo de nuevo.`);
    }
  };

  const retry = () => {
    stopCamera();
    setPhase("idle");
    setStatus("La cámara permanece apagada hasta que pulses “Iniciar cámara”.");
  };

  const cancel = () => {
    stopCamera();
    callbacksRef.current.onCancel();
  };

  const title =
    mode === "balance"
      ? "Equilibrio en un pie"
      : mode === "squats"
      ? "Sentadillas suaves"
      : mode === "pushups"
      ? "Flexiones exploradoras"
      : "Saltos estrella";

  return (
    <section className="ea-camera-card" aria-labelledby="camera-coach-title">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="camera-coach-title" className="font-display text-xl font-black">
            {title}
          </h2>
          <p className="mt-1 text-sm opacity-75">Coach de movimiento con cámara</p>
        </div>
        <button
          type="button"
          onClick={cancel}
          className="ea-button ea-button-soft !px-3 !py-2 text-sm"
          aria-label="Cerrar coach de movimiento"
        >
          Cerrar
        </button>
      </div>

      <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950" role="note">
        El procesamiento de imagen ocurre en este dispositivo; no se suben ni guardan fotos o video.
      </div>

      <div className="mt-4 rounded-xl bg-[#f0f6e9] p-3 text-sm leading-5 text-[#53685b]">
        <span className="ea-kicker">Reto seleccionado</span>
        <p className="mt-1">{instructions}</p>
      </div>

      <div className="relative mt-4 overflow-hidden rounded-xl bg-[#182c23]">
        <video
          ref={videoRef}
          className={`ea-camera-frame ${phase === "active" ? "" : "hidden"}`}
          autoPlay
          playsInline
          muted
          aria-label="Vista previa de cámara procesada localmente"
        />

        {phase === "active" && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
            <div
              className={`relative h-[85%] w-[64%] rounded-2xl border-4 transition-colors duration-200 ${
                isDoingExercise
                  ? "border-emerald-400 bg-emerald-400/10 shadow-[0_0_20px_rgba(52,211,153,0.45)]"
                  : "border-red-500 bg-red-500/10 shadow-[0_0_20px_rgba(239,68,68,0.4)]"
              }`}
              aria-label={isDoingExercise ? "Realizando ejercicio en verde" : "Sin ejercicio en rojo"}
            >
              <span
                className={`absolute -top-3 left-3 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold text-white ${
                  isDoingExercise ? "bg-emerald-600" : "bg-red-600"
                }`}
              >
                {isDoingExercise ? "Realizando ejercicio" : "Sin ejercicio"}
              </span>
            </div>
          </div>
        )}

        {phase !== "active" && (
          <div className="flex aspect-video items-center justify-center px-5 text-center text-sm text-white/80">
            {phase === "complete" ? "¡Reto completado!" : "La cámara solo se activa cuando pulsas Iniciar cámara."}
          </div>
        )}
      </div>

      <p className="mt-3 text-sm font-semibold" role="status" aria-live="polite">
        {status}
      </p>

      {phase === "active" && (
        <div className="mt-2 font-display text-2xl font-black" aria-live="polite">
          {mode === "balance"
            ? `Tiempo en postura: ${Math.min(balanceSeconds, balanceGoalSeconds)} / ${balanceGoalSeconds} s`
            : `${exerciseName}: ${count} / ${repetitionGoal}`}
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-3">
        {phase === "idle" && (
          <button type="button" onClick={startCamera} className="ea-button ea-button-primary">
            Iniciar cámara
          </button>
        )}
        {phase === "loading" && (
          <button type="button" disabled className="ea-button ea-button-soft">
            Preparando cámara…
          </button>
        )}
        {(phase === "error" || phase === "active") && (
          <button type="button" onClick={retry} className="ea-button ea-button-soft">
            Detener cámara
          </button>
        )}
        {phase === "error" && (
          <button type="button" onClick={startCamera} className="ea-button ea-button-primary">
            Probar de nuevo
          </button>
        )}
      </div>
    </section>
  );
}
