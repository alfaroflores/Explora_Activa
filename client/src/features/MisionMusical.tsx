import { useCallback, useEffect, useRef, useState } from "react";
import { Activity, Clock3, Music2, Shuffle, Video, X } from "lucide-react";
import type { Mission } from "./missions";

type PistaMusical = {
  id: string;
  enlace: string;
};

const pistasMusicales: PistaMusical[] = [
  {
    id: "2osdnFgcL1o",
    enlace: "https://www.youtube.com/watch?v=2osdnFgcL1o&list=RD2osdnFgcL1o&start_radio=1",
  },
  {
    id: "meV48Ypy0Xs",
    enlace: "https://www.youtube.com/watch?v=meV48Ypy0Xs&list=RDmeV48Ypy0Xs&start_radio=1",
  },
  {
    id: "8HpG0l9cLos",
    enlace: "https://www.youtube.com/watch?v=8HpG0l9cLos&list=RD8HpG0l9cLos&start_radio=1",
  },
  {
    id: "W7G_yhHIGkM",
    enlace: "https://www.youtube.com/watch?v=W7G_yhHIGkM&list=RDW7G_yhHIGkM&start_radio=1",
  },
  {
    id: "DiItGE3eAyQ",
    enlace: "https://www.youtube.com/watch?v=DiItGE3eAyQ&list=RDDiItGE3eAyQ&start_radio=1",
  },
];

function extractYouTubeId(rawUrlOrId: string): string {
  const trimmed = rawUrlOrId.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const vParam = parsed.searchParams.get("v");
    if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;
    const parts = parsed.pathname.split("/").filter(Boolean);
    const lastPart = parts[parts.length - 1];
    if (lastPart && /^[a-zA-Z0-9_-]{11}$/.test(lastPart)) return lastPart;
  } catch {
    // Fallback al ID original
  }
  return trimmed;
}

const LAST_TRACK_STORAGE_KEY = "explora_activa_last_music_track_v3";

function pickRandomTrackIndex(excludeIndex?: number): number {
  if (pistasMusicales.length <= 1) return 0;
  const candidates = pistasMusicales.map((_, idx) => idx).filter((idx) => idx !== excludeIndex);
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function getInitialUserTrackIndex(): number {
  try {
    const saved = window.localStorage.getItem(LAST_TRACK_STORAGE_KEY);
    const parsed = saved !== null ? Number(saved) : undefined;
    const validExclude =
      typeof parsed === "number" && !Number.isNaN(parsed) && parsed >= 0 && parsed < pistasMusicales.length
        ? parsed
        : undefined;
    const chosen = pickRandomTrackIndex(validExclude);
    window.localStorage.setItem(LAST_TRACK_STORAGE_KEY, String(chosen));
    return chosen;
  } catch {
    return Math.floor(Math.random() * pistasMusicales.length);
  }
}

type MisionMusicalProps = {
  mission: Mission;
  onComplete: () => void;
  onCancel: () => void;
};

export default function MisionMusical({ mission, onComplete, onCancel }: MisionMusicalProps) {
  const totalSeconds = mission.targetSeconds ?? 180;
  const [remainingSeconds, setRemainingSeconds] = useState(totalSeconds);
  const [trackIndex, setTrackIndex] = useState<number>(() => getInitialUserTrackIndex());
  const [isMoving, setIsMoving] = useState(false);
  const [cameraStatus, setCameraStatus] = useState<"starting" | "active" | "error">("starting");
  const [cameraMessage, setCameraMessage] = useState("Iniciando cámara para detectar movimiento…");

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const prevFrameRef = useRef<Uint8ClampedArray | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const movingRef = useRef(false);

  useEffect(() => {
    movingRef.current = isMoving;
  }, [isMoving]);

  const randomizeTrack = useCallback(() => {
    setTrackIndex((current) => {
      const next = pickRandomTrackIndex(current);
      try {
        window.localStorage.setItem(LAST_TRACK_STORAGE_KEY, String(next));
      } catch {
        // Ignorar errores de almacenamiento
      }
      return next;
    });
  }, []);

  const track = pistasMusicales[trackIndex] ?? pistasMusicales[0];
  const embedVideoId = extractYouTubeId(track.id || track.enlace);
  const minutes = Math.floor(remainingSeconds / 60).toString().padStart(2, "0");
  const seconds = (remainingSeconds % 60).toString().padStart(2, "0");

  useEffect(() => {
    let cancelled = false;

    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        if (!cancelled) {
          setCameraStatus("error");
          setCameraMessage("Este navegador no permite acceder a la cámara.");
        }
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 320 }, height: { ideal: 240 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraStatus("active");
        setCameraMessage("Cámara lista: muévete en verde para restar segundos; en rojo se detiene.");
      } catch {
        if (!cancelled) {
          setCameraStatus("error");
          setCameraMessage("No se pudo activar la cámara. Permite el acceso para contar el tiempo de baile.");
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  useEffect(() => {
    const sampleInterval = window.setInterval(() => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
        setIsMoving(false);
        return;
      }

      const w = 64;
      const h = 48;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, w, h);
      const frame = ctx.getImageData(0, 0, w, h).data;
      const prev = prevFrameRef.current;

      if (prev && prev.length === frame.length) {
        let changedPixels = 0;
        const totalPixels = w * h;
        for (let i = 0; i < frame.length; i += 4) {
          const diff =
            Math.abs(frame[i] - prev[i]) +
            Math.abs(frame[i + 1] - prev[i + 1]) +
            Math.abs(frame[i + 2] - prev[i + 2]);
          if (diff > 54) changedPixels += 1;
        }
        const ratio = changedPixels / totalPixels;
        setIsMoving(ratio > 0.025);
      } else {
        setIsMoving(false);
      }

      prevFrameRef.current = new Uint8ClampedArray(frame);
    }, 220);

    return () => window.clearInterval(sampleInterval);
  }, []);

  useEffect(() => {
    const countdown = window.setInterval(() => {
      if (!movingRef.current) return;
      setRemainingSeconds((current) => Math.max(0, current - 1));
    }, 1000);

    return () => window.clearInterval(countdown);
  }, []);

  return (
    <section
      className="ea-modal ea-music-mission"
      role="dialog"
      aria-modal="true"
      aria-labelledby="music-mission-title"
      onClick={(event) => event.stopPropagation()}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="ea-kicker">Misión musical · {Math.floor(totalSeconds / 60)} min</span>
          <h2 id="music-mission-title" className="font-display mt-1 text-2xl font-black text-[#194b3c]">
            {mission.title}
          </h2>
        </div>
        <button
          type="button"
          className="ea-button ea-button-soft !p-2"
          onClick={onCancel}
          aria-label="Salir de la misión musical"
        >
          <X size={18} />
        </button>
      </header>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="ea-youtube-frame">
          <iframe
            key={`${embedVideoId}-${trackIndex}`}
            src={`https://www.youtube.com/embed/${embedVideoId}?autoplay=1&controls=1&rel=0&playsinline=1`}
            title="Reproductor musical de YouTube"
            allow="autoplay; encrypted-media; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </div>

        <div
          className={`relative overflow-hidden rounded-xl border-4 transition-colors ${
            isMoving ? "border-emerald-500 bg-[#13291f]" : "border-rose-500 bg-[#271518]"
          }`}
        >
          <video
            ref={videoRef}
            className="aspect-video h-full w-full -scale-x-100 object-cover"
            autoPlay
            playsInline
            muted
          />
          <canvas ref={canvasRef} className="hidden" />
          <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5 rounded-full bg-black/75 px-2.5 py-1 text-xs font-extrabold text-white">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                isMoving ? "bg-emerald-400 animate-pulse" : "bg-rose-500"
              }`}
            />
            <span>{isMoving ? "VERDE · Restando tiempo" : "ROJO · Sin movimiento"}</span>
          </div>
          <div className="absolute bottom-2 left-2.5 right-2.5 rounded-lg bg-black/65 px-2.5 py-1 text-[11px] font-semibold text-white/95">
            <Video size={13} className="mr-1 inline" />
            {cameraStatus === "active" ? cameraMessage : cameraMessage}
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f0f6e9] p-3">
        <span className="inline-flex items-center gap-2 text-sm font-extrabold text-[#194b3c]">
          <Clock3 size={17} />
          <span>Tiempo restante (solo corre en verde)</span>
          <Activity size={16} className={isMoving ? "text-emerald-600" : "text-rose-500"} />
        </span>
        <span
          className={`font-display text-2xl font-black tabular-nums ${
            isMoving ? "text-emerald-600" : "text-rose-600"
          }`}
          aria-live="polite"
        >
          {minutes}:{seconds}
        </span>
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          className="ea-button ea-button-primary"
          onClick={onComplete}
          disabled={remainingSeconds > 0}
        >
          <Music2 size={16} />
          {remainingSeconds > 0 ? "Muévete en verde para completar…" : "Guardar misión"}
        </button>
        <button type="button" className="ea-button ea-button-soft" onClick={randomizeTrack}>
          <Shuffle size={16} /> Otra pista aleatoria
        </button>
        <a className="ea-button ea-button-soft" href={track.enlace} target="_blank" rel="noreferrer">
          Abrir en YouTube
        </a>
      </div>
    </section>
  );
}
