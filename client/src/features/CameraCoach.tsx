import { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, RotateCcw, X } from "lucide-react";

type CameraMode = "squats" | "pushups" | "jumping_jacks" | "dance" | string;

interface Landmark {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

interface PoseLandmarkerLike {
  detectForVideo: (
    video: HTMLVideoElement,
    timestampMs: number
  ) => { landmarks?: Landmark[][] };
  close?: () => void;
}

function angleDeg(a: Landmark, b: Landmark, c: Landmark): number {
  const abx = a.x - b.x;
  const aby = a.y - b.y;
  const cbx = c.x - b.x;
  const cby = c.y - b.y;
  const dot = abx * cbx + aby * cby;
  const magA = Math.hypot(abx, aby);
  const magC = Math.hypot(cbx, cby);
  if (magA === 0 || magC === 0) return 180;
  const cosVal = Math.max(-1, Math.min(1, dot / (magA * magC)));
  return (Math.acos(cosVal) * 180) / Math.PI;
}

function isVisible(pt?: Landmark): pt is Landmark {
  return Boolean(pt && (pt.visibility === undefined || pt.visibility >= 0.45));
}

async function createPoseDetector(): Promise<PoseLandmarkerLike | null> {
  try {
    const visionMod: any = await import("@mediapipe/tasks-vision");
    const { FilesetResolver, PoseLandmarker } = visionMod;
    if (!FilesetResolver || !PoseLandmarker) return null;

    const vision = await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
    );

    const landmarker = await PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath:
          "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
        delegate: "GPU",
      },
      runningMode: "VIDEO",
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });

    return landmarker;
  } catch {
    return null;
  }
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
  const [poseReady, setPoseReady] = useState(false);
  const [reps, setReps] = useState(0);
  const [phaseLabel, setPhaseLabel] = useState("Listo");
  const [hasMotion, setHasMotion] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(targetSeconds);
  const [statusMsg, setStatusMsg] = useState(
    exerciseKind === "jumping_jacks"
      ? "Colócate de cuerpo entero frente a la cámara: abre brazos y piernas arriba y luego ciérralos."
      : exerciseKind === "pushups"
      ? "Colócate de lado o en diagonal mostrando hombros, codos y muñecas; baja y sube el cuerpo."
      : "Colócate de cuerpo entero o perfil mostrando caderas, rodillas y tobillos; baja y sube."
  );

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const poseDetectorRef = useRef<PoseLandmarkerLike | null>(null);
  const prevLandmarksRef = useRef<Landmark[] | null>(null);
  const prevFrameRef = useRef<Uint8ClampedArray | null>(null);

  const repStageRef = useRef<"rest" | "active">("rest");
  const stageStartTimeRef = useRef<number>(0);
  const stageSamplesRef = useRef<number>(0);
  const lastRepTimeRef = useRef<number>(0);
  const motionHoldUntilRef = useRef<number>(0);

  const completed = isTimedOnly ? secondsLeft <= 0 : reps >= goalReps;

  const resetCycleRefs = () => {
    repStageRef.current = "rest";
    stageStartTimeRef.current = 0;
    stageSamplesRef.current = 0;
    lastRepTimeRef.current = 0;
    prevLandmarksRef.current = null;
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
    resetCycleRefs();
  };

  const startCamera = async () => {
    if (cameraActive || startingCamera) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatusMsg("Este navegador no permite acceder a la cámara.");
      return;
    }

    setStartingCamera(true);
    setStatusMsg("Abriendo cámara y cargando detector de postura…");

    try {
      const [stream, detector] = await Promise.all([
        navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "user",
            width: { ideal: 640 },
            height: { ideal: 480 },
          },
          audio: false,
        }),
        poseDetectorRef.current
          ? Promise.resolve(poseDetectorRef.current)
          : createPoseDetector(),
      ]);

      streamRef.current = stream;
      poseDetectorRef.current = detector;
      setPoseReady(Boolean(detector));

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }

      resetCycleRefs();
      setHasMotion(false);
      setCameraActive(true);
      setStartingCamera(false);
      setStatusMsg(
        detector
          ? `Detector corporal activo para ${exerciseTitle}. Realiza el movimiento completo.`
          : "Cámara activa en modo respaldo. Haz el movimiento completo del ejercicio."
      );
    } catch {
      setStartingCamera(false);
      setStatusMsg("No se pudo abrir la cámara. Revisa los permisos del navegador.");
    }
  };

  useEffect(() => {
    return () => {
      stopCamera();
      poseDetectorRef.current?.close?.();
      poseDetectorRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!cameraActive || completed) return;

    const fallbackCanvas = document.createElement("canvas");
    fallbackCanvas.width = 64;
    fallbackCanvas.height = 48;
    const fallbackCtx = fallbackCanvas.getContext("2d", { willReadFrequently: true });

    const registerRep = (now: number) => {
      repStageRef.current = "rest";
      stageSamplesRef.current = 0;
      lastRepTimeRef.current = now;
      setPhaseLabel("Completado / Listo");
      setReps((prev) => {
        const next = prev + 1;
        setStatusMsg(`¡Repetición ${next} de ${goalReps} válida!`);
        return next;
      });
    };

    const interval = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return;

      const now = Date.now();
      const detector = poseDetectorRef.current;

      if (detector) {
        let landmarks: Landmark[] | undefined;
        try {
          const res = detector.detectForVideo(video, performance.now());
          landmarks = res.landmarks?.[0];
        } catch {
          landmarks = undefined;
        }

        if (landmarks && landmarks.length >= 29) {
          const prev = prevLandmarksRef.current;
          prevLandmarksRef.current = landmarks;

          // Calcula movimiento real de articulaciones clave (excluyendo solo cabeza)
          const keyIndices = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
          let jointDisp = 0;
          let countJoints = 0;
          if (prev) {
            for (const idx of keyIndices) {
              if (isVisible(landmarks[idx]) && isVisible(prev[idx])) {
                jointDisp += Math.hypot(
                  landmarks[idx].x - prev[idx].x,
                  landmarks[idx].y - prev[idx].y
                );
                countJoints += 1;
              }
            }
          }
          const avgDisp = countJoints > 0 ? jointDisp / countJoints : 0;

          if (avgDisp > 0.012) {
            motionHoldUntilRef.current = now + 400;
            setHasMotion(true);
          } else if (now > motionHoldUntilRef.current) {
            setHasMotion(false);
          }

          if (exerciseKind === "squats") {
            const leftOk =
              isVisible(landmarks[23]) &&
              isVisible(landmarks[25]) &&
              isVisible(landmarks[27]);
            const rightOk =
              isVisible(landmarks[24]) &&
              isVisible(landmarks[26]) &&
              isVisible(landmarks[28]);

            if (leftOk || rightOk) {
              const kneeAngle = leftOk
                ? angleDeg(landmarks[23], landmarks[25], landmarks[27])
                : angleDeg(landmarks[24], landmarks[26], landmarks[28]);

              const hipY = leftOk ? landmarks[23].y : landmarks[24].y;
              const kneeY = leftOk ? landmarks[25].y : landmarks[26].y;

              // Sentadilla profunda: ángulo de rodilla <= 118° y cadera descendiendo hacia altura de rodilla
              const inSquatDown = kneeAngle <= 118 && hipY >= kneeY - 0.14;
              const backUp = kneeAngle >= 152;

              if (repStageRef.current === "rest") {
                if (inSquatDown) {
                  stageSamplesRef.current += 1;
                  if (stageSamplesRef.current >= 2) {
                    repStageRef.current = "active";
                    stageStartTimeRef.current = now;
                    stageSamplesRef.current = 0;
                    setPhaseLabel("Sentadilla abajo");
                    setStatusMsg("Buena bajada en sentadilla · sube extendiendo piernas.");
                  }
                } else {
                  stageSamplesRef.current = 0;
                }
              } else if (
                backUp &&
                now - stageStartTimeRef.current >= 450 &&
                now - lastRepTimeRef.current >= 800
              ) {
                stageSamplesRef.current += 1;
                if (stageSamplesRef.current >= 2) {
                  registerRep(now);
                }
              } else {
                stageSamplesRef.current = 0;
              }
            }
          } else if (exerciseKind === "pushups") {
            const leftArmOk =
              isVisible(landmarks[11]) &&
              isVisible(landmarks[13]) &&
              isVisible(landmarks[15]);
            const rightArmOk =
              isVisible(landmarks[12]) &&
              isVisible(landmarks[14]) &&
              isVisible(landmarks[16]);

            if (leftArmOk || rightArmOk) {
              const elbowAngle = leftArmOk
                ? angleDeg(landmarks[11], landmarks[13], landmarks[15])
                : angleDeg(landmarks[12], landmarks[14], landmarks[16]);

              const shoulder = leftArmOk ? landmarks[11] : landmarks[12];
              const hip = leftArmOk ? landmarks[23] : landmarks[24];
              const torsoHorizontal =
                isVisible(shoulder) && isVisible(hip)
                  ? Math.abs(shoulder.y - hip.y) < 0.36
                  : true;

              // Flexión: flexión clara del codo (<= 112°) en postura de plancha/inclinada
              const inPushupDown = elbowAngle <= 112 && torsoHorizontal;
              const pushedUp = elbowAngle >= 148;

              if (repStageRef.current === "rest") {
                if (inPushupDown) {
                  stageSamplesRef.current += 1;
                  if (stageSamplesRef.current >= 2) {
                    repStageRef.current = "active";
                    stageStartTimeRef.current = now;
                    stageSamplesRef.current = 0;
                    setPhaseLabel("Flexión abajo");
                    setStatusMsg("Codos flexionados · empuja hacia arriba para contar.");
                  }
                } else {
                  stageSamplesRef.current = 0;
                }
              } else if (
                pushedUp &&
                now - stageStartTimeRef.current >= 400 &&
                now - lastRepTimeRef.current >= 800
              ) {
                stageSamplesRef.current += 1;
                if (stageSamplesRef.current >= 2) {
                  registerRep(now);
                }
              } else {
                stageSamplesRef.current = 0;
              }
            }
          } else if (exerciseKind === "jumping_jacks") {
            const wristsOk = isVisible(landmarks[15]) && isVisible(landmarks[16]);
            const shouldersOk = isVisible(landmarks[11]) && isVisible(landmarks[12]);
            const anklesOk = isVisible(landmarks[27]) && isVisible(landmarks[28]);

            if (wristsOk && shouldersOk && anklesOk) {
              const avgShoulderY = (landmarks[11].y + landmarks[12].y) / 2;
              const handsAboveShoulders =
                landmarks[15].y < avgShoulderY - 0.04 &&
                landmarks[16].y < avgShoulderY - 0.04;

              const shoulderWidth = Math.max(
                0.05,
                Math.abs(landmarks[11].x - landmarks[12].x)
              );
              const ankleSpread = Math.abs(landmarks[27].x - landmarks[28].x);

              const legsOpen = ankleSpread >= shoulderWidth * 1.45;
              const legsClosed = ankleSpread <= shoulderWidth * 1.05;
              const handsLowered =
                landmarks[15].y > avgShoulderY + 0.03 &&
                landmarks[16].y > avgShoulderY + 0.03;

              const inStarOpen = handsAboveShoulders && legsOpen;
              const backToClosed = legsClosed && handsLowered;

              if (repStageRef.current === "rest") {
                if (inStarOpen) {
                  stageSamplesRef.current += 1;
                  if (stageSamplesRef.current >= 2) {
                    repStageRef.current = "active";
                    stageStartTimeRef.current = now;
                    stageSamplesRef.current = 0;
                    setPhaseLabel("Estrella abierta");
                    setStatusMsg("¡Abierto! Ahora junta pies y baja brazos para cerrar.");
                  }
                } else {
                  stageSamplesRef.current = 0;
                }
              } else if (
                backToClosed &&
                now - stageStartTimeRef.current >= 350 &&
                now - lastRepTimeRef.current >= 700
              ) {
                stageSamplesRef.current += 1;
                if (stageSamplesRef.current >= 2) {
                  registerRep(now);
                }
              } else {
                stageSamplesRef.current = 0;
              }
            }
          }
          return;
        }
      }

      // Modo respaldo si el modelo de postura no está disponible
      if (!fallbackCtx) return;
      fallbackCtx.drawImage(video, 0, 0, fallbackCanvas.width, fallbackCanvas.height);
      const frame = fallbackCtx.getImageData(
        0,
        0,
        fallbackCanvas.width,
        fallbackCanvas.height
      ).data;
      const prev = prevFrameRef.current;
      if (!prev) {
        prevFrameRef.current = new Uint8ClampedArray(frame);
        return;
      }

      let diffSum = 0;
      let count = 0;
      for (let y = Math.floor(fallbackCanvas.height * 0.3); y < fallbackCanvas.height; y++) {
        for (let x = 0; x < fallbackCanvas.width; x++) {
          const i = (y * fallbackCanvas.width + x) * 4;
          diffSum +=
            (Math.abs(frame[i] - prev[i]) +
              Math.abs(frame[i + 1] - prev[i + 1]) +
              Math.abs(frame[i + 2] - prev[i + 2])) /
            3;
          count += 1;
        }
      }
      prevFrameRef.current = new Uint8ClampedArray(frame);
      const score = count > 0 ? diffSum / count : 0;

      if (score > 8) {
        motionHoldUntilRef.current = now + 400;
        setHasMotion(true);
      } else if (now > motionHoldUntilRef.current) {
        setHasMotion(false);
      }

      if (repStageRef.current === "rest") {
        if (score >= 15) {
          stageSamplesRef.current += 1;
          if (stageSamplesRef.current >= 3) {
            repStageRef.current = "active";
            stageStartTimeRef.current = now;
            stageSamplesRef.current = 0;
            setPhaseLabel("En ejecución");
          }
        } else {
          stageSamplesRef.current = 0;
        }
      } else if (
        score <= 5.5 &&
        now - stageStartTimeRef.current >= 550 &&
        now - lastRepTimeRef.current >= 1000
      ) {
        stageSamplesRef.current += 1;
        if (stageSamplesRef.current >= 3) {
          registerRep(now);
        }
      }
    }, 120);

    return () => window.clearInterval(interval);
  }, [cameraActive, completed, exerciseKind, goalReps]);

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
    resetCycleRefs();
    setStatusMsg("Contador reiniciado. ¡Vamos de nuevo!");
  };

  const frameIsGreen = cameraActive && hasMotion;

  return (
    <div className="space-y-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <span className="ea-kicker">
            Coach de movimiento · {poseReady ? "Postura IA" : "Cámara"}
          </span>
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

        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-3 py-1 text-xs font-extrabold text-white shadow ${
              frameIsGreen ? "bg-emerald-600" : "bg-rose-600"
            }`}
          >
            {frameIsGreen ? "En movimiento / Ejecutando" : "Sin movimiento"}
          </span>
          <span className="rounded-full bg-black/65 px-3 py-1 text-xs font-bold text-white">
            {phaseLabel}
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
