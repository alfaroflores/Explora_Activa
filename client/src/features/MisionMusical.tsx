import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, ExternalLink, Pause, Play, Volume2, X } from "lucide-react";
import type { Mission } from "./missions";

export interface DanceMusicTrack {
  id: string;
  title: string;
  youtubeUrl: string;
  youtubeEmbedUrl: string;
  bpm: number;
  notes: number[];
}

const DANCE_MUSIC_TRACKS: DanceMusicTrack[] = [
  {
    id: "yt-baile-1",
    title: "Ritmo Tropical Activo (YouTube)",
    youtubeUrl: "https://www.youtube.com/watch?v=2Vv-BfVoq4g",
    youtubeEmbedUrl: "https://www.youtube.com/embed/2Vv-BfVoq4g?autoplay=1&loop=1",
    bpm: 118,
    notes: [261.63, 329.63, 392.0, 523.25, 392.0, 329.63],
  },
  {
    id: "yt-baile-2",
    title: "Pulso Urbano Libre (YouTube)",
    youtubeUrl: "https://www.youtube.com/watch?v=kJQP7kiw5Fk",
    youtubeEmbedUrl: "https://www.youtube.com/embed/kJQP7kiw5Fk?autoplay=1&loop=1",
    bpm: 124,
    notes: [293.66, 349.23, 440.0, 587.33, 440.0, 349.23],
  },
  {
    id: "yt-baile-3",
    title: "Compás Festivo Trujillo (YouTube)",
    youtubeUrl: "https://www.youtube.com/watch?v=RgKAFK5djSk",
    youtubeEmbedUrl: "https://www.youtube.com/embed/RgKAFK5djSk?autoplay=1&loop=1",
    bpm: 114,
    notes: [329.63, 392.0, 493.88, 659.25, 493.88, 392.0],
  },
  {
    id: "yt-baile-4",
    title: "Cardio Dance Express (YouTube)",
    youtubeUrl: "https://www.youtube.com/watch?v=OPf0YbXqDm0",
    youtubeEmbedUrl: "https://www.youtube.com/embed/OPf0YbXqDm0?autoplay=1&loop=1",
    bpm: 128,
    notes: [246.94, 329.63, 415.3, 493.88, 415.3, 329.63],
  },
  {
    id: "yt-baile-5",
    title: "Sabor y Movimiento (YouTube)",
    youtubeUrl: "https://www.youtube.com/watch?v=JGwWNGJdvx8",
    youtubeEmbedUrl: "https://www.youtube.com/embed/JGwWNGJdvx8?autoplay=1&loop=1",
    bpm: 120,
    notes: [277.18, 349.23, 415.3, 554.37, 415.3, 349.23],
  },
  {
    id: "yt-baile-6",
    title: "Energía en Pista (YouTube)",
    youtubeUrl: "https://www.youtube.com/watch?v=09R8_2nJtjg",
    youtubeEmbedUrl: "https://www.youtube.com/embed/09R8_2nJtjg?autoplay=1&loop=1",
    bpm: 122,
    notes: [261.63, 349.23, 440.0, 523.25, 440.0, 349.23],
  },
];

export default function MisionMusical({
  mission,
  onComplete,
  onCancel,
}: {
  mission: Mission;
  onComplete: () => void;
  onCancel: () => void;
}) {
  const targetSeconds = mission.targetSeconds ?? 180;

  // Elige automáticamente al azar una de las pistas al abrir el reto
  const selectedTrack = useMemo(() => {
    const idx = Math.floor(Math.random() * DANCE_MUSIC_TRACKS.length);
    return DANCE_MUSIC_TRACKS[idx];
  }, []);

  const [started, setStarted] = useState(false);
  const [moving, setMoving] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(targetSeconds);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState("");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const prevFrameRef = useRef<Uint8ClampedArray | null>(null);

  const timeFinished = secondsLeft <= 0;

  // Cámara frontal para detectar movimiento
  useEffect(() => {
    let active = true;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Cámara no disponible; el reloj avanzará mientras estés activo.");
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
          setCameraError("Sin permiso de cámara; el reloj avanzará con el ritmo.");
        }
      });

    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  // Detección de movimiento por diferencia de píxeles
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

  // Pulso musical continuo de la pista elegida al azar
  useEffect(() => {
    if (!started || timeFinished) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    audioCtxRef.current = ctx;
    let step = 0;
    const intervalMs = Math.round((60 / selectedTrack.bpm) * 1000);

    const beatTimer = window.setInterval(() => {
      if (ctx.state === "suspended") void ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = step % 2 === 0 ? "triangle" : "sine";
      osc.frequency.value = selectedTrack.notes[step % selectedTrack.notes.length];

      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.11, ctx.currentTime + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
      step += 1;
    }, intervalMs);

    return () => {
      window.clearInterval(beatTimer);
      void ctx.close();
      audioCtxRef.current = null;
    };
  }, [started, timeFinished, selectedTrack]);

  // Cuenta regresiva: solo baja en movimiento; al llegar a 0 habilita Completar reto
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
          <span className="ea-kicker">Baile libre · Música aleatoria</span>
          <h2 className="font-display mt-1 text-2xl font-black text-[#194b3c]">
            {mission.title}
          </h2>
          <p className="mt-1 text-xs text-[#66786e]">
            Música elegida al azar: <strong>{selectedTrack.title}</strong>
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
          className="h-56 w-full -scale-x-100 object-cover sm:h-64"
        />
        <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-black/65 px-3 py-1 text-xs font-bold text-white">
          <Volume2 size={14} className="text-emerald-400" />
          <span>{selectedTrack.title}</span>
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
            ? "¡Tiempo completado! Pulsa Completar reto para guardar"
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
        <div className="overflow-hidden rounded-xl border border-[#dce8d2] bg-[#f7faf3] p-2">
          <div className="mb-1.5 flex items-center justify-between text-xs text-[#53685b]">
            <span className="font-bold text-[#194b3c]">
              Reproductor de YouTube ({selectedTrack.title})
            </span>
            <a
              href={selectedTrack.youtubeUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-bold text-[#21866b] underline"
            >
              Abrir en YouTube <ExternalLink size={12} />
            </a>
          </div>
          <iframe
            src={selectedTrack.youtubeEmbedUrl}
            title={selectedTrack.title}
            allow="autoplay; encrypted-media"
            className="h-24 w-full rounded-lg border-0"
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
