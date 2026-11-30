import { useCallback, useEffect, useState } from "react";
import { Clock3, Music2, Shuffle, X } from "lucide-react";
import type { Mission } from "./missions";

type PistaMusical = {
  id: string;
  estilo: string;
  nombre: string;
  enlace: string;
};

const pistasMusicales: PistaMusical[] = [
  {
    id: "bqao21Zc5nM",
    estilo: "Baile activo",
    nombre: "Pista de baile 1",
    enlace: "https://www.youtube.com/watch?v=bqao21Zc5nM",
  },
  {
    id: "aDboXzu2AvQ",
    estilo: "Ritmo bailable",
    nombre: "Pista de baile 2",
    enlace: "https://www.youtube.com/watch?v=aDboXzu2AvQ",
  },
  {
    id: "y6120QOlsfU",
    estilo: "Selva / Fiesta amazónica",
    nombre: "Ritmo de la Selva",
    enlace: "https://www.youtube.com/watch?v=y6120QOlsfU",
  },
  {
    id: "kJQP7kiw5Fk",
    estilo: "Huayno / Andino bailable",
    nombre: "Ritmo Huayno",
    enlace: "https://www.youtube.com/watch?v=kJQP7kiw5Fk",
  },
  {
    id: "9bZkp7q19f0",
    estilo: "Tobas / Carnaval bailable",
    nombre: "Ritmo Tobas",
    enlace: "https://www.youtube.com/watch?v=9bZkp7q19f0",
  },
  {
    id: "3tmd-ClpJxA",
    estilo: "Mix bailable",
    nombre: "Ritmo Tropical Activo",
    enlace: "https://www.youtube.com/watch?v=3tmd-ClpJxA",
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

const LAST_TRACK_STORAGE_KEY = "explora_activa_last_music_track_v2";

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
  const totalSeconds = mission.targetSeconds ?? 120;
  const [remainingSeconds, setRemainingSeconds] = useState(totalSeconds);
  const [trackIndex, setTrackIndex] = useState<number>(() => getInitialUserTrackIndex());

  const selectTrack = useCallback((nextIndex: number) => {
    const safeIndex = ((nextIndex % pistasMusicales.length) + pistasMusicales.length) % pistasMusicales.length;
    setTrackIndex(safeIndex);
    try {
      window.localStorage.setItem(LAST_TRACK_STORAGE_KEY, String(safeIndex));
    } catch {
      // Ignorar errores de almacenamiento
    }
  }, []);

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
    const interval = window.setInterval(() => {
      setRemainingSeconds((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearInterval(interval);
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
          <span className="ea-kicker">Misión musical · {track.estilo}</span>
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

      <p className="mt-3 text-sm leading-6 text-[#66786e]">
        Muévete a tu ritmo durante {Math.floor(totalSeconds / 60)} minutos. Pista activa: <strong>{track.nombre}</strong> ({track.estilo}).
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {pistasMusicales.map((item, idx) => (
          <button
            key={`${item.id}-${idx}`}
            type="button"
            onClick={() => selectTrack(idx)}
            className={`rounded-full px-2.5 py-1 text-xs font-bold transition ${
              idx === trackIndex
                ? "bg-[#194b3c] text-white"
                : "bg-[#f0f5e9] text-[#194b3c] hover:bg-[#e1ecd4]"
            }`}
          >
            {item.estilo}
          </button>
        ))}
      </div>

      <div className="ea-youtube-frame mt-4">
        <iframe
          key={`${embedVideoId}-${trackIndex}`}
          src={`https://www.youtube.com/embed/${embedVideoId}?autoplay=1&controls=1&rel=0&playsinline=1`}
          title={`${track.nombre}, reproductor de YouTube`}
          allow="autoplay; encrypted-media; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f0f6e9] p-3">
        <span className="inline-flex items-center gap-2 text-sm font-extrabold text-[#194b3c]">
          <Clock3 size={17} /> Tiempo restante
        </span>
        <span className="font-display text-2xl font-black tabular-nums text-[#21866b]" aria-live="polite">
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
          {remainingSeconds > 0 ? "Sigue moviéndote…" : "Guardar misión"}
        </button>
        <button type="button" className="ea-button ea-button-soft" onClick={randomizeTrack}>
          <Shuffle size={16} /> Otra pista aleatoria
        </button>
        <a className="ea-button ea-button-soft" href={track.enlace} target="_blank" rel="noreferrer">
          Abrir pista en YouTube
        </a>
      </div>
    </section>
  );
}
