import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, ExternalLink, Pause, Play, Volume2, X } from "lucide-react";
import type { Mission } from "./missions";

export interface DanceYoutubeTrack {
  id: string;
  label: string;
  videoId: string;
  watchUrl: string;
  embedUrl: string;
}

const CHOREO_VIDEO_ID = "odCjQ12AG9A";
const CYCLE_STORAGE_KEY = "explora_activa_dance_cycle_v1";

const ALL_DANCE_TRACKS: DanceYoutubeTrack[] = [
  {
    id: "baile-1",
    label: "Pista de baile #1",
    videoId: "meV48Ypy0Xs",
    watchUrl: "https://www.youtube.com/watch?v=meV48Ypy0Xs",
    embedUrl: "https://www.youtube.com/embed/meV48Ypy0Xs?autoplay=1&loop=1&playlist=meV48Ypy0Xs",
  },
  {
    id: "baile-2",
    label: "Pista de baile #2",
    videoId: "aDboXzu2AvQ",
    watchUrl: "https://www.youtube.com/watch?v=aDboXzu2AvQ",
    embedUrl: "https://www.youtube.com/embed/aDboXzu2AvQ?autoplay=1&loop=1&playlist=aDboXzu2AvQ",
  },
  {
    id: "baile-3",
    label: "Pista de baile #3",
    videoId: "5-69FiDvaSw",
    watchUrl: "https://www.youtube.com/watch?v=5-69FiDvaSw",
    embedUrl: "https://www.youtube.com/embed/5-69FiDvaSw?autoplay=1&loop=1&playlist=5-69FiDvaSw",
  },
  {
    id: "baile-4",
    label: "Pista de baile #4",
    videoId: "xeh46HWGaOs",
    watchUrl: "https://www.youtube.com/watch?v=xeh46HWGaOs",
    embedUrl: "https://www.youtube.com/embed/xeh46HWGaOs?autoplay=1&loop=1&playlist=xeh46HWGaOs",
  },
  {
    id: "baile-5-coreo",
    label: "Coreografía de baile (Movible)",
    videoId: CHOREO_VIDEO_ID,
    watchUrl: `https://www.youtube.com/watch?v=${CHOREO_VIDEO_ID}`,
    embedUrl: `https://www.youtube.com/embed/${CHOREO_VIDEO_ID}?autoplay=1&loop=1&playlist=${CHOREO_VIDEO_ID}`,
  },
  {
    id: "baile-6",
    label: "Pista de baile #6",
    videoId: "fGxiZxuOafg",
    watchUrl: "https://www.youtube.com/watch?v=fGxiZxuOafg",
    embedUrl: "https://www.youtube.com/embed/fGxiZxuOafg?autoplay=1&loop=1&playlist=fGxiZxuOafg",
  },
];

const QR_EVENT_DANCE_TRACK: DanceYoutubeTrack = {
  id: "qr-baile-grupal",
  label: "Video oficial de baile QR",
  videoId: "Td_RlqNzVBo",
  watchUrl: "https://www.youtube.com/watch?v=Td_RlqNzVBo",
  embedUrl: "https://www.youtube.com/embed/Td_RlqNzVBo?autoplay=1&loop=1&playlist=Td_RlqNzVBo",
};

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Genera una cola sin repetir en la que odCjQ12AG9A aparece en la posición 2 o 3 (índice 1 o 2)
function buildBalancedDanceQueue(): string[] {
  const others = shuffleArray(
    ALL_DANCE_TRACKS.filter((t) => t.videoId !== CHOREO_VIDEO_ID).map((t) => t.videoId)
  );
  const targetSlot = Math.random() < 0.5 ? 1 : 2; // 2º o 3º lugar
  const queue = [...others];
  queue.splice(targetSlot, 0, CHOREO_VIDEO_ID);
  return queue;
}

function pickNextDanceTrackId(): string {
  try {
    const raw = window.localStorage.getItem(CYCLE_STORAGE_KEY);
    let queue: string[] = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(queue) || queue.length === 0) {
      queue = buildBalancedDanceQueue();
    }
    const nextId = queue.shift() ?? CHOREO_VIDEO_ID;
    window.localStorage.setItem(CYCLE_STORAGE_KEY, JSON.stringify(queue));
    return nextId;
  } catch {
    return CHOREO_VIDEO_ID;
  }
}

export default function MisionMusical({
  mission,
  forcedVideoId,
  onComplete,
  onCancel,
}: {
  mission: Mission;
  forcedVideoId?: string;
  onComplete: () => void;
  onCancel: () => void;
}) {
  const targetSeconds = mission.targetSeconds ?? 180;

  const isQrDanceEvent =
    Boolean(mission.specialEvent) ||
    mission.eventCode === "baile-zamba" ||
    forcedVideoId === QR_EVENT_DANCE_TRACK.videoId;

  const selectedTrack = useMemo<DanceYoutubeTrack>(() => {
    if (isQrDanceEvent) {
      return QR_EVENT_DANCE_TRACK;
    }
    const chosenId = pickNextDanceTrackId();
    return (
      ALL_DANCE_TRACKS.find((t) => t.videoId === chosenId) ??
      ALL_DANCE_TRACKS.find((t) => t.videoId === CHOREO_VIDEO_ID) ??
      ALL_DANCE_TRACKS[0]
    );
  }, [isQrDanceEvent, mission.id]);

  const [started, setStarted] = useState(false);
  const [moving, setMoving] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(targetSeconds);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState("");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const prevFrameRef = useRef<Uint8ClampedArray | null>(null);

  const timeFinished = secondsLeft <= 0;

  useEffect(() => {
    let active = true;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Cámara no disponible; el reloj avanzará mientras bailas.");
      return;
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "user" }, audio: false })
      .then((stream) => {
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setCameraReady(true);
      })
      .catch(() => {
        if (active) {
          setCameraError("Sin permiso de cámara; el reloj avanzará mientras estés activo.");
        }
      });

    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!started || !cameraReady || timeFinished) return;
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 48;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    const detector = window.setInterval(() => {
      if (!videoRef.current || !ctx || videoRef.current.readyState < 2) return;
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      const frame = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const prev = prevFrameRef.current;

      if (prev) {
        let diffSum = 0;
        for (let i = 0; i < frame.length; i += 16) {
          diffSum +=
            Math.abs(frame[i] - prev[i]) +
            Math.abs(frame[i + 1] - prev[i + 1]) +
            Math.abs(frame[i + 2] - prev[i + 2]);
        }
        const avgDiff = diffSum / (frame.length / 16);
        setMoving(avgDiff > 16);
      }
      prevFrameRef.current = new Uint8ClampedArray(frame);
    }, 350);

    return () => window.clearInterval(detector);
  }, [started, cameraReady, timeFinished]);

  useEffect(() => {
    if (!started || timeFinished) return;
    const timer = window.setInterval(() => {
      if (!moving && cameraReady) return;
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setStarted(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [started, moving, cameraReady, timeFinished]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div className="space-y-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <span className="ea-kicker">
            {isQrDanceEvent ? "Evento de baile QR" : "Baile libre · Secuencia aleatoria"}
          </span>
          <h2 className="font-display mt-1 text-2xl font-black text-[#194b3c]">
            {mission.title}
          </h2>
          <p className="mt-1 text-xs text-[#66786e]">
            {isQrDanceEvent
              ? "Video asignado para todos los participantes del QR."
              : `Pista de esta ronda: ${selectedTrack.label}`}
          </p>
        </div>
        <button
          type="button"
          className="ea-button ea-button-soft !p-2"
          onClick={onCancel}
          aria-label="Cerrar misión"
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
          className="h-44 w-full -scale-x-100 object-cover sm:h-52"
        />
        <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-black/65 px-3 py-1 text-xs font-bold text-white">
          <Volume2 size={14} className="text-emerald-400" />
          <span>{selectedTrack.label}</span>
        </div>
        <div
          className={`absolute bottom-3 left-3 rounded-full px-3 py-1 text-xs font-extrabold text-white ${
            timeFinished
              ? "bg-emerald-600/95"
              : !started
              ? "bg-slate-700/85"
              : moving || !cameraReady
              ? "bg-emerald-600/90"
              : "bg-rose-600/90"
          }`}
        >
          {timeFinished
            ? "¡Tiempo completado! Ya puedes guardar tu misión"
            : !started
            ? "Pulsa Iniciar baile para comenzar"
            : moving || !cameraReady
            ? "En movimiento · Reloj activo"
            : "Detenido · Muévete para continuar"}
        </div>
        <div className="absolute bottom-3 right-3 rounded-xl bg-white/95 px-3 py-1 font-display text-lg font-black tabular-nums text-[#194b3c]">
          {mins}:{secs}
        </div>
      </div>

      {started && !timeFinished && (
        <div className="overflow-hidden rounded-2xl border border-[#dce8d2] bg-[#f7faf3] p-3">
          <div className="mb-2 flex items-center justify-between text-xs text-[#53685b]">
            <span className="font-bold text-[#194b3c]">
              Reproductor de YouTube · {selectedTrack.label}
            </span>
            <a
              href={selectedTrack.watchUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-bold text-[#21866b] underline"
            >
              Abrir en YouTube <ExternalLink size={12} />
            </a>
          </div>
          <iframe
            src={selectedTrack.embedUrl}
            title={selectedTrack.label}
            allow="autoplay; encrypted-media"
            allowFullScreen
            className="h-64 w-full rounded-xl border-0 sm:h-80"
          />
        </div>
      )}

      {cameraError && (
        <p className="rounded-xl bg-[#fff7e9] px-3 py-2 text-xs text-[#75582f]">
          {cameraError}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {!timeFinished ? (
          !started ? (
            <button
              type="button"
              className="ea-button ea-button-primary flex-1"
              onClick={() => setStarted(true)}
            >
              <Play size={16} /> Iniciar baile
            </button>
          ) : (
            <button
              type="button"
              className="ea-button ea-button-soft flex-1"
              onClick={() => setStarted(false)}
            >
              <Pause size={16} /> Pausar
            </button>
          )
        ) : (
          <button
            type="button"
            className="ea-button ea-button-primary w-full"
            onClick={onComplete}
          >
            <CheckCircle2 size={16} /> Completar reto y guardar misión
          </button>
        )}
      </div>
    </div>
  );
}
