import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
  Compass,
  Footprints,
  History,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  PartyPopper,
  Play,
  Shield,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";
import AvatarSetup, {
  avatarOptions,
  resolveAvatarSrc,
  resolvePublicAsset,
} from "../features/AvatarSetup";
import BusinessView from "../features/BusinessView";
import ExploreView from "../features/ExploreView";
import HistoryView from "../features/HistoryView";
import ProfileView from "../features/ProfileView";
import RouteView from "../features/RouteView";
import WelcomeView from "../features/WelcomeView";
import {
  getLocalDayKey,
  missions,
  specialEventMissions,
  type Mission,
} from "../features/missions";
import MissionCards from "../features/MissionCards";
import MisionMusical from "../features/MisionMusical";
import EventQrScanner from "../features/EventQrScanner";
import { useRouteTracker } from "../features/useRouteTracker";
import type { RoutePoint } from "../features/geometry";
import type { ExploraProfile } from "../features/types";

type Tab = "explorar" | "ruta" | "misiones" | "historial" | "perfil" | "planes";
type AvatarKey = "explorer1" | "explorer2" | "explorer3";

interface EventComment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

interface StoredAccount {
  id: string;
  email: string;
  profile: ExploraProfile;
  activities: any[];
  completedMissionsByDay?: Record<string, string[]>;
  eventComments?: Record<string, EventComment[]>;
}

interface LocalAuthStore {
  activeAccountId: string | null;
  accounts: Record<string, StoredAccount>;
}

interface ActiveEventSession {
  eventCode: string;
  title: string;
  subtitle: string;
  kind: "baile" | "flexiones";
  mission: Mission;
}

export const COVER_IMAGE_URL = resolvePublicAsset("exploraactiva-cover.webp");

const CameraCoach = lazy(() => import("../features/CameraCoach"));

const navItems = [
  { id: "explorar" as const, label: "Explorar", icon: Compass },
  { id: "ruta" as const, label: "Ruta Activa", icon: Footprints },
  { id: "misiones" as const, label: "Misiones", icon: Sparkles },
  { id: "historial" as const, label: "Historial", icon: History },
  { id: "perfil" as const, label: "Mi perfil", icon: UserRound },
  { id: "planes" as const, label: "Membresías", icon: Award },
];

const AUTH_STORAGE_KEY = "explora_activa_local_auth_v2";

function isSameLocalDay(dateValue: unknown, todayKey: string): boolean {
  if (!dateValue) return true;
  const parsed = new Date(dateValue as string | number | Date);
  if (Number.isNaN(parsed.getTime())) return true;
  return getLocalDayKey(parsed) === todayKey;
}

function applyFavicon(iconUrl: string) {
  if (!iconUrl) return;
  const rels = ["icon", "shortcut icon", "apple-touch-icon"];
  rels.forEach((rel) => {
    let link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
    if (!link) {
      link = document.createElement("link");
      link.rel = rel;
      document.head.appendChild(link);
    }
    link.type = "image/webp";
    link.href = iconUrl;
  });
}

function loadAuthStore(): LocalAuthStore {
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return { activeAccountId: null, accounts: {} };
    const parsed = JSON.parse(raw) as LocalAuthStore;
    return {
      activeAccountId: parsed.activeAccountId ?? null,
      accounts: parsed.accounts ?? {},
    };
  } catch {
    return { activeAccountId: null, accounts: {} };
  }
}

function saveAuthStore(store: LocalAuthStore) {
  try {
    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignorar errores de almacenamiento
  }
}

function buildNewAccount(
  displayName: string,
  email: string,
  avatarKey: AvatarKey
): StoredAccount {
  const cleanEmail =
    email.trim().toLowerCase() ||
    `${displayName.trim().toLowerCase().replace(/\s+/g, ".")}@explora.local`;
  const id = `acc_${btoa(unescape(encodeURIComponent(cleanEmail))).replace(
    /=+$/,
    ""
  )}`;
  const profile = {
    id: Date.now(),
    userId: Date.now(),
    displayName: displayName.trim() || "Explorador",
    email: cleanEmail,
    avatarKey,
    points: 100,
    totalPoints: 100,
    totalActivities: 0,
    streakDays: 1,
    badges: ["primer-paso"],
    onboardingComplete: true,
  } as unknown as ExploraProfile;

  return {
    id,
    email: cleanEmail,
    profile,
    activities: [],
    completedMissionsByDay: {},
    eventComments: {},
  };
}

function AuthPortalModal({
  accounts,
  initialMode = "login",
  onClose,
  onLoginExisting,
  onCreateAccount,
}: {
  accounts: StoredAccount[];
  initialMode?: "login" | "register";
  onClose: () => void;
  onLoginExisting: (accountId: string) => void;
  onCreateAccount: (
    displayName: string,
    email: string,
    avatarKey: AvatarKey
  ) => void;
}) {
  const [mode, setMode] = useState<"login" | "register">(
    accounts.length === 0 ? "register" : initialMode
  );
  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    accounts[0]?.id ?? ""
  );
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [avatarKey, setAvatarKey] = useState<AvatarKey>("explorer1");

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) {
      toast.error("Escribe tu nombre de explorador.");
      return;
    }
    onCreateAccount(displayName, email, avatarKey);
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccountId) {
      toast.error("Selecciona una cuenta o crea una nueva.");
      return;
    }
    onLoginExisting(selectedAccountId);
  };

  return (
    <div
      data-exercise-modal="true"
      className="ea-modal-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <section
        className="ea-modal max-w-lg"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="ea-kicker">Cuenta de ExploraActiva</span>
            <h2
              id="auth-modal-title"
              className="font-display mt-1 text-2xl font-black text-[#194b3c]"
            >
              {mode === "login" ? "Iniciar sesión" : "Crear tu cuenta"}
            </h2>
          </div>
          <button
            type="button"
            className="ea-button ea-button-soft !p-2"
            onClick={onClose}
            aria-label="Cerrar"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-[#f0f5e9] p-1">
          <button
            type="button"
            className={`ea-button !rounded-xl !py-2 text-xs font-bold ${
              mode === "login"
                ? "ea-button-primary"
                : "bg-transparent text-[#194b3c]"
            }`}
            onClick={() => setMode("login")}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            className={`ea-button !rounded-xl !py-2 text-xs font-bold ${
              mode === "register"
                ? "ea-button-primary"
                : "bg-transparent text-[#194b3c]"
            }`}
            onClick={() => setMode("register")}
          >
            Crear cuenta
          </button>
        </div>

        {mode === "login" ? (
          <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
            {accounts.length > 0 ? (
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#60746a]">
                  Cuentas guardadas en este navegador
                </label>
                <div className="space-y-2">
                  {accounts.map((acc) => {
                    const avSrc = resolveAvatarSrc(acc.profile.avatarKey);
                    const active = selectedAccountId === acc.id;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => setSelectedAccountId(acc.id)}
                        className={`flex w-full items-center justify-between rounded-2xl border p-3 text-left transition ${
                          active
                            ? "border-[#21866b] bg-[#f0f5e9]"
                            : "border-[#e6e9df] bg-white hover:bg-[#fafcf7]"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src={avSrc}
                            alt={acc.profile.displayName}
                            className="h-10 w-10 rounded-full object-cover"
                          />
                          <div>
                            <div className="text-sm font-bold text-[#194b3c]">
                              {acc.profile.displayName}
                            </div>
                            <div className="text-xs text-[#60746a]">
                              {acc.email}
                            </div>
                          </div>
                        </div>
                        <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-[#21866b]">
                          {Number(
                            (acc.profile as any).totalPoints ??
                              (acc.profile as any).points ??
                              0
                          )}{" "}
                          pts
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#fff5df] p-4 text-sm text-[#795a33]">
                Aún no hay cuentas guardadas. Cambia a <strong>Crear cuenta</strong>{" "}
                para registrar tu perfil.
              </div>
            )}
            <button
              type="submit"
              disabled={accounts.length === 0}
              className="ea-button ea-button-primary w-full disabled:opacity-50"
            >
              Entrar a mi cuenta
            </button>
          </form>
        ) : (
          <form onSubmit={handleCreateSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#60746a]">
                Nombre o apodo
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Ej. Valeria"
                className="mt-1.5 w-full rounded-xl border border-[#d6ddd0] bg-white px-3.5 py-2.5 text-sm text-[#194b3c] outline-none focus:border-[#21866b]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#60746a]">
                Correo (opcional)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu.correo@ejemplo.com"
                className="mt-1.5 w-full rounded-xl border border-[#d6ddd0] bg-white px-3.5 py-2.5 text-sm text-[#194b3c] outline-none focus:border-[#21866b]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#60746a]">
                Elige tu avatar
              </label>
              <div className="mt-2 grid grid-cols-3 gap-2.5">
                {avatarOptions.map((option) => {
                  const src = resolveAvatarSrc(option.id);
                  const isSelected = avatarKey === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setAvatarKey(option.id as AvatarKey)}
                      className={`flex flex-col items-center gap-1.5 rounded-2xl border p-2.5 text-xs font-bold transition ${
                        isSelected
                          ? "border-[#21866b] bg-[#f0f5e9] text-[#194b3c]"
                          : "border-[#e6e9df] bg-white text-[#60746a]"
                      }`}
                    >
                      <img
                        src={src}
                        alt={option.name}
                        className="h-12 w-12 rounded-full object-cover"
                      />
                      <span>{option.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <button
              type="submit"
              className="ea-button ea-button-primary w-full"
            >
              Crear y guardar cuenta
            </button>
          </form>
        )}
      </section>
    </div>
  );
}

function EventDirectModal({
  session,
  comments,
  onAddComment,
  onStartNow,
  onClose,
}: {
  session: ActiveEventSession;
  comments: EventComment[];
  onAddComment: (text: string) => void;
  onStartNow: () => void;
  onClose: () => void;
}) {
  const [commentText, setCommentText] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    onAddComment(commentText.trim());
    setCommentText("");
  };

  return (
    <div
      data-exercise-modal="true"
      className="ea-modal-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <section
        className="ea-modal max-w-xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-direct-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3">
          <div>
            <span className="ea-kicker">
              Evento desbloqueado por QR ·{" "}
              {session.kind === "baile" ? "Baile" : "10 Flexiones"}
            </span>
            <h2
              id="event-direct-title"
              className="font-display mt-1 text-2xl font-black text-[#194b3c]"
            >
              {session.title}
            </h2>
            <p className="mt-1 text-sm text-[#66786e]">{session.subtitle}</p>
          </div>
          <button
            type="button"
            className="ea-button ea-button-soft !p-2"
            onClick={onClose}
            aria-label="Cerrar evento"
          >
            <X size={18} />
          </button>
        </header>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            className="ea-button ea-button-primary flex-1"
            onClick={onStartNow}
          >
            <Play size={16} /> Iniciar evento
          </button>
          <button
            type="button"
            className="ea-button ea-button-soft"
            onClick={onClose}
          >
            Volver
          </button>
        </div>

        <div className="mt-6 rounded-2xl border border-[#e3eadc] bg-[#fafcf7] p-4">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#194b3c]">
            <MessageSquare size={15} className="text-[#21866b]" />
            <span>Comentarios del evento ({comments.length})</span>
          </div>

          <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Escribe un comentario sobre este evento..."
              className="w-full rounded-xl border border-[#d6ddd0] bg-white px-3 py-2 text-xs text-[#194b3c] outline-none focus:border-[#21866b]"
            />
            <button
              type="submit"
              className="ea-button ea-button-primary shrink-0 !px-3.5 !py-2 text-xs"
            >
              Comentar
            </button>
          </form>

          <div className="mt-3 max-h-44 space-y-2 overflow-y-auto">
            {comments.length === 0 ? (
              <p className="text-xs text-[#75847b]">
                Aún no hay comentarios en este evento.
              </p>
            ) : (
              comments.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-[#e6e9df] bg-white p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between font-bold text-[#194b3c]">
                    <span>{item.author}</span>
                    <span className="text-[11px] font-normal text-[#839087]">
                      {item.createdAt}
                    </span>
                  </div>
                  <p className="mt-1 text-[#53685b]">{item.text}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function LoadingScreen({ label }: { label: string }) {
  return (
    <main className="ea-page grid min-h-screen place-items-center">
      <div className="text-center">
        <Loader2 className="mx-auto animate-spin text-[#21866b]" size={34} />
        <p className="mt-3 text-sm font-bold text-[#60746a]">{label}</p>
      </div>
    </main>
  );
}

const badgeDetails: Record<
  string,
  { title: string; message: string; symbol: string; isEventBadge?: boolean }
> = {
  "primer-paso": {
    title: "Primer paso",
    message: "¡Tu aventura ya comenzó! Sigue explorando y moviéndote.",
    symbol: "🌱",
  },
  constancia: {
    title: "Movimiento constante",
    message: "Cinco actividades completadas. ¡Tu esfuerzo se nota!",
    symbol: "⭐",
  },
  "racha-3": {
    title: "Tres días en marcha",
    message: "Tres días con movimiento: mantén ese gran ritmo.",
    symbol: "🔥",
  },
  "ruta-activa": {
    title: "Ruta Activa",
    message: "¡Has recorrido 500 metros corriendo!",
    symbol: "🏃",
  },
  "evento-10-flexiones-camara": {
    title: "Campeón/a de Flexiones QR",
    message:
      "¡Completaste el evento especial de 10 flexiones con cámara! Insignia animada exclusiva.",
    symbol: "💪",
    isEventBadge: true,
  },
  "evento-baile-zamba": {
    title: "Estrella del Evento de Baile",
    message:
      "¡Completaste el evento especial de baile! Insignia animada exclusiva.",
    symbol: "💃",
    isEventBadge: true,
  },
};

function BadgeCelebration({
  badgeKey,
  onClose,
}: {
  badgeKey: string;
  onClose: () => void;
}) {
  const badge = badgeDetails[badgeKey] ?? {
    title: badgeKey,
    message: "¡Nueva insignia desbloqueada!",
    symbol: "🏅",
    isEventBadge: false,
  };
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      data-exercise-modal="true"
      className="ea-modal-backdrop ea-celebration-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <section
        className="ea-celebration"
        role="dialog"
        aria-modal="true"
        aria-labelledby="badge-celebration-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          autoFocus
          className="ea-celebration-close"
          onClick={onClose}
          aria-label="Cerrar celebración"
        >
          <X size={19} />
        </button>
        <div className="ea-confetti" aria-hidden="true">
          {Array.from({ length: 24 }, (_, index) => (
            <i
              key={index}
              style={
                {
                  "--confetti-index": index,
                  "--confetti-x": `${(index - 11.5) * 16}px`,
                  "--confetti-y": `${-(30 + (index % 5) * 22)}px`,
                  "--confetti-rotate": `${index * 53}deg`,
                  "--confetti-delay": `${index * 16}ms`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
        <span className="ea-celebration-kicker">
          <PartyPopper size={16} />
          {badge.isEventBadge
            ? "¡Insignia animada de evento!"
            : "¡Logro desbloqueado!"}
        </span>
        <div
          className={`ea-celebration-medal ${
            badge.isEventBadge
              ? "animate-bounce ring-4 ring-amber-300/80"
              : "animate-pulse"
          }`}
          aria-hidden="true"
        >
          <span className="inline-block animate-spin [animation-duration:6s]">
            {badge.symbol}
          </span>
        </div>
        <h2
          id="badge-celebration-title"
          className="font-display text-3xl font-black text-[#194b3c]"
        >
          {badge.title}
        </h2>
        <p className="mt-2 max-w-sm text-sm leading-6 text-[#62756a]">
          {badge.message}
        </p>
        <button
          type="button"
          className="ea-button ea-button-primary mt-6"
          onClick={onClose}
        >
          ¡Seguir explorando!
        </button>
      </section>
    </div>
  );
}

function Dashboard({
  profile,
  activities: initialActivities,
  completedMissionsByDay: initialCompletedByDay = {},
  eventComments = {},
  logout,
  initialTab = "explorar",
  demoMode = false,
  onUpdateLocalAccount,
}: {
  profile: ExploraProfile;
  activities?: any[];
  completedMissionsByDay?: Record<string, string[]>;
  eventComments?: Record<string, EventComment[]>;
  logout: () => Promise<void>;
  initialTab?: Tab;
  demoMode?: boolean;
  onUpdateLocalAccount?: (updater: (acc: StoredAccount) => StoredAccount) => void;
}) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [editProfile, setEditProfile] = useState(false);
  const [cameraMission, setCameraMission] = useState<Mission | null>(null);
  const [musicMission, setMusicMission] = useState<Mission | null>(null);
  const [eventScannerOpen, setEventScannerOpen] = useState(false);
  const [activeEventSession, setActiveEventSession] =
    useState<ActiveEventSession | null>(null);
  const [location, setLocation] = useState<RoutePoint | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");
  const [missionStart, setMissionStart] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [celebrationBadges, setCelebrationBadges] = useState<string[]>([]);
  const [localCompletedByDay, setLocalCompletedByDay] = useState<
    Record<string, string[]>
  >(() => initialCompletedByDay);
  const watchIdRef = useRef<number | null>(null);
  const tracker = useRouteTracker();
  const utils = trpc.useUtils();
  const activitiesQuery = trpc.explora.activities.useQuery(undefined, {
    enabled: !demoMode,
    retry: false,
  });
  const saveProfileMutation = trpc.explora.saveProfile.useMutation();
  const completeMutation = trpc.explora.completeActivity.useMutation();
  const activities = demoMode
    ? initialActivities ?? []
    : activitiesQuery.data ?? [];
  const todayKey = getLocalDayKey();

  const completedTitles = useMemo(() => {
    const set = new Set<string>([
      ...(initialCompletedByDay[todayKey] ?? []),
      ...(localCompletedByDay[todayKey] ?? []),
    ]);
    for (const activity of activities) {
      if (
        activity.activityType === "mission" &&
        isSameLocalDay(activity.createdAt, todayKey) &&
        activity.title
      ) {
        set.add(activity.title);
      }
    }
    return set;
  }, [activities, todayKey, initialCompletedByDay, localCompletedByDay]);

  const avatarSrc = resolveAvatarSrc(profile.avatarKey);
  const hasActiveModal = Boolean(
    cameraMission ||
      musicMission ||
      eventScannerOpen ||
      activeEventSession ||
      celebrationBadges.length > 0
  );

  useEffect(() => {
    if (!hasActiveModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [hasActiveModal]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const updateProfile = async (displayName: string, avatarKey: AvatarKey) => {
    if (demoMode) {
      onUpdateLocalAccount?.((acc) => ({
        ...acc,
        profile: { ...acc.profile, displayName, avatarKey },
      }));
      setEditProfile(false);
      toast.success("Perfil actualizado y guardado.");
      return;
    }
    try {
      await saveProfileMutation.mutateAsync({ displayName, avatarKey });
      await utils.explora.profile.invalidate();
      setEditProfile(false);
      toast.success("Perfil actualizado.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "No se pudo guardar el perfil."
      );
    }
  };

  const completeActivity = async (payload: {
    activityType: "mission" | "walking" | "running";
    title: string;
    durationSeconds: number;
    route: RoutePoint[];
    distanceMeters?: number;
    eventBadgeKey?: string;
  }) => {
    const isWalkOrRun =
      payload.activityType === "walking" || payload.activityType === "running";
    const dayKey = getLocalDayKey(new Date());

    if (payload.activityType === "mission" && payload.title) {
      setLocalCompletedByDay((prev) => {
        const currentDay = prev[dayKey] ?? [];
        if (currentDay.includes(payload.title)) return prev;
        return {
          ...prev,
          [dayKey]: [...currentDay, payload.title],
        };
      });
    }

    if (demoMode) {
      const earnedBadges: string[] = [];
      if (activities.length === 0) earnedBadges.push("primer-paso");
      if (payload.eventBadgeKey) {
        earnedBadges.push(payload.eventBadgeKey);
      } else if (
        payload.activityType === "mission" &&
        payload.title.toLowerCase().includes("flexion")
      ) {
        earnedBadges.push("evento-10-flexiones-camara");
      }
      const nextActivity = {
        id: Date.now(),
        activityType: payload.activityType,
        title: payload.title,
        durationSeconds: payload.durationSeconds,
        distanceMeters: payload.distanceMeters ?? 0,
        route: payload.route,
        routeData: payload.route,
        createdAt: new Date().toISOString(),
      };
      onUpdateLocalAccount?.((acc) => {
        const currentBadges = Array.isArray((acc.profile as any).badges)
          ? (acc.profile as any).badges
          : [];
        const mergedBadges = Array.from(
          new Set([...currentBadges, ...earnedBadges])
        );
        const prevPoints = Number(
          (acc.profile as any).totalPoints ?? (acc.profile as any).points ?? 0
        );
        const nextPoints = prevPoints + 50;
        const nextTotalActivities = acc.activities.length + 1;
        const prevDayTitles = acc.completedMissionsByDay?.[dayKey] ?? [];
        const nextDayTitles =
          payload.activityType === "mission" &&
          payload.title &&
          !prevDayTitles.includes(payload.title)
            ? [...prevDayTitles, payload.title]
            : prevDayTitles;

        return {
          ...acc,
          activities: isWalkOrRun
            ? [nextActivity, ...acc.activities]
            : acc.activities,
          completedMissionsByDay: {
            ...(acc.completedMissionsByDay ?? {}),
            [dayKey]: nextDayTitles,
          },
          profile: {
            ...acc.profile,
            points: nextPoints,
            totalPoints: nextPoints,
            totalActivities: nextTotalActivities,
            lastActivityDate: dayKey,
            badges: mergedBadges,
          } as ExploraProfile,
        };
      });
      if (earnedBadges.length) {
        setCelebrationBadges(earnedBadges);
      } else {
        toast.success(`"${payload.title}" completada y guardada · +50 puntos.`);
      }
      return;
    }

    const result = await completeMutation.mutateAsync(payload);
    await Promise.all([
      utils.explora.profile.invalidate(),
      utils.explora.activities.invalidate(),
    ]);
    const allBadges = Array.from(
      new Set([
        ...(result.earnedBadges ?? []),
        ...(payload.eventBadgeKey ? [payload.eventBadgeKey] : []),
      ])
    );
    if (allBadges.length) {
      setCelebrationBadges(allBadges);
    } else {
      toast.success(
        `"${payload.title}" completada · +${result.points} puntos · racha ${result.streakDays} día(s).`
      );
    }
  };

  const handleDeleteHistoryActivity = (activityId: number | string) => {
    if (demoMode) {
      onUpdateLocalAccount?.((acc) => ({
        ...acc,
        activities: acc.activities.filter(
          (item) => String(item.id) !== String(activityId)
        ),
      }));
      toast.success("Recorrido eliminado del historial.");
      return;
    }
    toast.info("Recorrido eliminado de la vista.");
  };

  const startMission = (mission: Mission) => {
    setMissionStart(Date.now());
    if (mission.music) {
      setMusicMission(mission);
      return;
    }
    setCameraMission(mission);
  };

  const completeMission = async (mission: Mission) => {
    try {
      await completeActivity({
        activityType: "mission",
        title: mission.title,
        durationSeconds: Math.max(
          1,
          Math.floor((Date.now() - missionStart) / 1000)
        ),
        route: [],
        distanceMeters: 0,
        eventBadgeKey: mission.specialEvent ? mission.badgeKey : undefined,
      });
      setCameraMission(null);
      setMusicMission(null);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "No se pudo completar la misión."
      );
    }
  };

  const handleEventCode = (rawValue: string) => {
    const normalized = rawValue.trim().toLowerCase();
    let candidate = normalized;

    try {
      const url = new URL(rawValue, window.location.origin);
      const paramCode = (
        url.searchParams.get("event") ??
        url.searchParams.get("evento") ??
        ""
      )
        .trim()
        .toLowerCase();
      if (paramCode) {
        candidate = paramCode;
      }
    } catch {
      // Si no es URL válida, evaluar el texto directo
    }

    const isDanceEvent =
      candidate.includes("baile-zamba") ||
      candidate.includes("qr-evento-baile-de-la-zamba") ||
      candidate.includes("baile") ||
      candidate.includes("zamba");

    if (isDanceEvent) {
      const baseDanceMission =
        specialEventMissions.find((m) => m.eventCode === "baile-zamba") ??
        missions[missions.length - 1];
      const qrDanceMission: Mission = {
        ...baseDanceMission,
        music: true,
        specialEvent: true,
        eventCode: "baile-zamba",
      };
      setEventScannerOpen(false);
      setActiveEventSession({
        eventCode: "baile-zamba",
        title: "Evento: Baile con cámara (3 min)",
        subtitle:
          "QR de evento validado. Todos bailarán con el video oficial del evento.",
        kind: "baile",
        mission: qrDanceMission,
      });
      toast.success("QR de evento de baile validado.");
      return;
    }

    const isPushupEvent =
      candidate.includes("10-flexiones-camara") ||
      candidate.includes("qr-mision-10-flexiones-con-camara") ||
      candidate.includes("flexiones");

    if (isPushupEvent) {
      const pushupMission =
        specialEventMissions.find(
          (m) =>
            m.eventCode === "10-flexiones-camara" ||
            m.id === "10-flexiones-camara"
        ) ?? missions[0];
      setEventScannerOpen(false);
      setActiveEventSession({
        eventCode: "10-flexiones-camara",
        title: "Evento: 10 flexiones con cámara",
        subtitle:
          "QR de evento validado. Pulsa Iniciar evento para abrir la cámara o deja un comentario.",
        kind: "flexiones",
        mission: pushupMission,
      });
      toast.success("QR de evento de flexiones validado.");
      return;
    }

    toast.error("El código QR no es válido para ningún evento.");
  };

  const handleAddEventComment = (text: string) => {
    if (!activeEventSession) return;
    const newComment: EventComment = {
      id: `cmt_${Date.now()}`,
      author: profile.displayName || "Explorador",
      text,
      createdAt: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };
    if (demoMode) {
      onUpdateLocalAccount?.((acc) => {
        const existing = acc.eventComments?.[activeEventSession.eventCode] ?? [];
        return {
          ...acc,
          eventComments: {
            ...(acc.eventComments ?? {}),
            [activeEventSession.eventCode]: [newComment, ...existing],
          },
        };
      });
    }
    toast.success("Comentario publicado en el evento.");
  };

  const handleStartDirectEvent = () => {
    if (!activeEventSession) return;
    const targetMission = activeEventSession.mission;
    setActiveEventSession(null);
    startMission(targetMission);
  };

  useEffect(() => {
    const eventCode = new URLSearchParams(window.location.search).get("event");
    if (eventCode)
      handleEventCode(
        `${window.location.origin}/?event=${encodeURIComponent(eventCode)}`
      );
  }, []);

  const locate = () => {
    if (!navigator.geolocation) {
      setLocationMessage("Este navegador no ofrece ubicación GPS.");
      return;
    }
    setLocationLoading(true);
    setLocationMessage("Activando seguimiento GPS en tiempo real…");

    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setLocationLoading(false);
        setLocationMessage(
          "GPS activo en tiempo real: tu avatar y tu radar se moverán contigo al caminar."
        );
      },
      (err) => {
        setLocationLoading(false);
        setLocationMessage(
          err.code === err.PERMISSION_DENIED
            ? "Permiso de ubicación denegado. Activa el GPS para seguir tu movimiento en el mapa."
            : "No se pudo obtener una ubicación precisa."
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  };

  const onSaveRun = async (data: {
    activityType: "walking" | "running";
    title: string;
    durationSeconds: number;
    route: RoutePoint[];
    distanceMeters?: number;
  }) => completeActivity({ ...data, route: data.route });

  const activeTab = navItems.find((item) => item.id === tab)!;
  const renderView = () => {
    if (editProfile) {
      return (
        <AvatarSetup
          initialName={profile.displayName}
          initialAvatar={profile.avatarKey}
          onSave={updateProfile}
          isSaving={saveProfileMutation.isPending}
          mode="profile"
          onCancel={() => setEditProfile(false)}
        />
      );
    }
    if (tab === "explorar") {
      return (
        <ExploreView
          center={location}
          locationLoading={locationLoading}
          locationMessage={locationMessage}
          onLocate={locate}
          completedTitles={completedTitles}
          avatarSrc={avatarSrc}
          onStartMission={startMission}
          onScanEvent={() => setEventScannerOpen(true)}
        />
      );
    }
    if (tab === "ruta") {
      return (
        <RouteView
          tracker={tracker}
          avatarSrc={avatarSrc}
          onSave={onSaveRun}
        />
      );
    }
    if (tab === "misiones") {
      return (
        <div className="space-y-4">
          <header>
            <span className="ea-kicker">Retos con cámara</span>
            <h1 className="font-display mt-1 text-3xl font-black text-[#194b3c]">
              Catálogo de misiones
            </h1>
            <p className="mt-2 text-sm text-[#75847b]">
              Las misiones se completan mediante cámara o módulo musical.
            </p>
          </header>
          <MissionCards
            missions={missions}
            completedTitles={completedTitles}
            onStart={startMission}
          />
        </div>
      );
    }
    if (tab === "historial") {
      return !demoMode && activitiesQuery.isLoading ? (
        <LoadingScreen label="Cargando historial…" />
      ) : (
        <HistoryView
          activities={activities}
          avatarSrc={avatarSrc}
          onDeleteActivity={handleDeleteHistoryActivity}
        />
      );
    }
    if (tab === "perfil") {
      return (
        <ProfileView
          profile={profile}
          activities={activities}
          onEdit={() => setEditProfile(true)}
        />
      );
    }
    return <BusinessView />;
  };

  const changeTab = (next: Tab) => {
    setTab(next);
    setEditProfile(false);
    setMobileMenuOpen(false);
  };

  return (
    <>
      <div
        className={`ea-shell ${
          hasActiveModal ? "pointer-events-none select-none" : ""
        }`}
      >
        <aside className="ea-sidebar">
          <div className="ea-brand">
            <span className="ea-brand-mark">
              <Footprints size={21} />
            </span>
            <span className="ea-brand-name">ExploraActiva</span>
          </div>
          <nav className="ea-nav" aria-label="Navegación principal">
            {navItems.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className={tab === id && !editProfile ? "active" : ""}
                onClick={() => changeTab(id)}
                title={label}
              >
                <Icon size={19} />
                <span className="ea-nav-label">{label}</span>
              </button>
            ))}
          </nav>
          <div className="ea-sidebar-note mt-auto rounded-2xl bg-[#f0f5e9] p-3 text-xs leading-5 text-[#60746a]">
            <Shield size={15} className="mb-1 text-[#21866b]" />
            Beta experimental. Cuida tu privacidad y muévete en lugares seguros.
          </div>
        </aside>

        <main className="ea-main">
          <div className="ea-content">
            <header className="ea-topbar">
              <div className="flex items-center gap-3">
                <button
                  className="ea-button ea-button-soft !p-2 sm:hidden"
                  type="button"
                  onClick={() => setMobileMenuOpen((v) => !v)}
                  aria-label="Abrir menú"
                >
                  <Menu size={19} />
                </button>
                <div>
                  <div className="ea-kicker">{activeTab.label}</div>
                  <div className="text-sm font-bold text-[#194b3c]">
                    Hola, {profile.displayName}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => changeTab("perfil")}
                  className="rounded-full"
                  aria-label="Abrir perfil"
                >
                  <img src={avatarSrc} alt="" className="ea-avatar-mini" />
                </button>
                <button
                  type="button"
                  className="ea-button ea-button-soft !px-3 !py-2 text-xs"
                  onClick={() => void logout()}
                >
                  <LogOut size={15} />
                  <span className="hidden sm:inline">Salir</span>
                </button>
              </div>
            </header>

            {mobileMenuOpen && (
              <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl border border-[#e6e9df] bg-white p-2 sm:hidden">
                {navItems.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    className={`ea-button !justify-start !rounded-xl !px-3 !py-2 text-xs ${
                      tab === id ? "ea-button-primary" : "ea-button-soft"
                    }`}
                    onClick={() => changeTab(id)}
                  >
                    <Icon size={15} />
                    {label}
                  </button>
                ))}
              </div>
            )}

            <div className="ea-view-enter">{renderView()}</div>
          </div>
        </main>

        <nav className="ea-pill-nav" aria-label="Navegación móvil">
          {navItems.slice(0, 5).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={tab === id && !editProfile ? "active" : ""}
              onClick={() => changeTab(id)}
              type="button"
            >
              <Icon size={19} />
              <span>{label.replace("Mi ", "")}</span>
            </button>
          ))}
        </nav>
      </div>

      {cameraMission && (
        <div
          data-exercise-modal="true"
          className="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto bg-slate-950/70 p-3 backdrop-blur-xs sm:p-6"
          role="dialog"
          aria-modal="true"
          onClick={() => setCameraMission(null)}
        >
          <div
            className="relative z-[10000] my-auto w-full max-w-xl rounded-3xl bg-white p-4 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <Suspense
              fallback={
                <div className="py-8 text-center text-sm font-bold text-[#60746a]">
                  Preparando el módulo de cámara…
                </div>
              }
            >
              <CameraCoach
                initialMode={cameraMission.camera}
                targetCount={cameraMission.targetCount}
                targetSeconds={cameraMission.targetSeconds}
                onComplete={() => void completeMission(cameraMission)}
                onCancel={() => setCameraMission(null)}
              />
            </Suspense>
          </div>
        </div>
      )}

      {musicMission && (
        <div
          data-exercise-modal="true"
          className="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto bg-slate-950/70 p-3 backdrop-blur-xs sm:p-6"
          role="dialog"
          aria-modal="true"
          onClick={() => setMusicMission(null)}
        >
          <div
            className="relative z-[10000] my-auto w-full max-w-xl rounded-3xl bg-white p-4 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <MisionMusical
              mission={musicMission}
              onComplete={() => void completeMission(musicMission)}
              onCancel={() => setMusicMission(null)}
            />
          </div>
        </div>
      )}

      {eventScannerOpen && (
        <div data-exercise-modal="true" className="ea-modal-backdrop">
          <EventQrScanner
            onDetected={handleEventCode}
            onClose={() => setEventScannerOpen(false)}
          />
        </div>
      )}

      {activeEventSession && (
        <EventDirectModal
          session={activeEventSession}
          comments={eventComments[activeEventSession.eventCode] ?? []}
          onAddComment={handleAddEventComment}
          onStartNow={handleStartDirectEvent}
          onClose={() => setActiveEventSession(null)}
        />
      )}

      {celebrationBadges.length > 0 && (
        <BadgeCelebration
          badgeKey={celebrationBadges[0]}
          onClose={() =>
            setCelebrationBadges((current) => current.slice(1))
          }
        />
      )}
    </>
  );
}

export default function Home() {
  const { loading, user, logout } = useAuth();
  const [authStore, setAuthStore] = useState<LocalAuthStore>(() =>
    loadAuthStore()
  );
  const [authModalMode, setAuthModalMode] = useState<
    "login" | "register" | null
  >(null);
  const activeAccount = authStore.activeAccountId
    ? authStore.accounts[authStore.activeAccountId] ?? null
    : null;
  const profileQuery = trpc.explora.profile.useQuery(undefined, {
    enabled: Boolean(user) && !activeAccount,
    retry: false,
  });
  const saveProfileMutation = trpc.explora.saveProfile.useMutation();

  useEffect(() => {
    applyFavicon(COVER_IMAGE_URL);
  }, []);

  const updateStore = (updater: (prev: LocalAuthStore) => LocalAuthStore) => {
    setAuthStore((prev) => {
      const next = updater(prev);
      saveAuthStore(next);
      return next;
    });
  };

  const openAuthPortal = (mode: "login" | "register") => {
    try {
      startLogin();
    } catch {
      setAuthModalMode(mode);
    }
  };

  const handleCreateAccount = (
    displayName: string,
    email: string,
    avatarKey: AvatarKey
  ) => {
    const newAccount = buildNewAccount(displayName, email, avatarKey);
    updateStore((prev) => ({
      activeAccountId: newAccount.id,
      accounts: { ...prev.accounts, [newAccount.id]: newAccount },
    }));
    setAuthModalMode(null);
    toast.success(`¡Cuenta creada para ${newAccount.profile.displayName}!`);
  };

  const handleLoginExisting = (accountId: string) => {
    const existing = authStore.accounts[accountId];
    if (!existing) return;
    updateStore((prev) => ({ ...prev, activeAccountId: accountId }));
    setAuthModalMode(null);
    toast.success(`Bienvenido de nuevo, ${existing.profile.displayName}.`);
  };

  const handleUpdateActiveAccount = (
    updater: (acc: StoredAccount) => StoredAccount
  ) => {
    if (!activeAccount) return;
    updateStore((prev) => {
      const current = prev.accounts[activeAccount.id];
      if (!current) return prev;
      return {
        ...prev,
        accounts: { ...prev.accounts, [current.id]: updater(current) },
      };
    });
  };

  const handleLogout = async () => {
    if (activeAccount) {
      updateStore((prev) => ({ ...prev, activeAccountId: null }));
      toast.success("Sesión cerrada. Tu cuenta queda guardada.");
      return;
    }
    await logout();
  };

  if (loading && !activeAccount)
    return <LoadingScreen label="Preparando tu espacio de exploración…" />;

  if (activeAccount) {
    return (
      <Dashboard
        profile={activeAccount.profile}
        activities={activeAccount.activities}
        completedMissionsByDay={activeAccount.completedMissionsByDay ?? {}}
        eventComments={activeAccount.eventComments ?? {}}
        logout={handleLogout}
        demoMode
        onUpdateLocalAccount={handleUpdateActiveAccount}
      />
    );
  }

  if (!user) {
    return (
      <>
        <WelcomeView onLogin={() => openAuthPortal("login")} />
        {authModalMode && (
          <AuthPortalModal
            accounts={Object.values(authStore.accounts)}
            initialMode={authModalMode}
            onClose={() => setAuthModalMode(null)}
            onLoginExisting={handleLoginExisting}
            onCreateAccount={handleCreateAccount}
          />
        )}
      </>
    );
  }

  if (profileQuery.isLoading)
    return <LoadingScreen label="Cargando tu perfil…" />;
  const profile = profileQuery.data;
  if (!profile?.onboardingComplete) {
    return (
      <AvatarSetup
        initialName={user.name || "Explorador"}
        onSave={async (displayName, avatarKey) => {
          try {
            await saveProfileMutation.mutateAsync({ displayName, avatarKey });
            await profileQuery.refetch();
            toast.success("¡Perfil listo! A explorar.");
          } catch (error) {
            toast.error(
              error instanceof Error
                ? error.message
                : "No se pudo guardar el perfil."
            );
          }
        }}
        isSaving={saveProfileMutation.isPending}
      />
    );
  }
  return <Dashboard profile={profile} logout={logout} />;
}
