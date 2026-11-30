export type CameraChallenge = "balance" | "squats" | "pushups" | "jumps";

export type Mission = {
  id: string;
  title: string;
  category: string;
  description: string;
  duration: string;
  points: number;
  level: "Suave" | "Intermedio";
  camera?: CameraChallenge;
  targetCount?: number;
  targetSeconds?: number;
  music?: boolean;
  qr?: boolean;
  eventCode?: string;
  specialEvent?: boolean;
  badgeKey?: string;
  offset: { lat: number; lng: number };
};

export const missions: Mission[] = [
  {
    id: "sentadillas-suaves",
    title: "Sentadillas suaves",
    category: "Fuerza y control",
    description:
      "Completa 5 sentadillas cómodas en aproximadamente 2 minutos. La cámara cuenta cada bajada y subida; no fuerces el rango de movimiento.",
    duration: "Hasta 2 min",
    points: 20,
    level: "Suave",
    camera: "squats",
    targetCount: 5,
    offset: { lat: 0.0005, lng: -0.0005 },
  },
  {
    id: "flexiones-exploradoras",
    title: "Flexiones exploradoras",
    category: "Fuerza y control",
    description:
      "Haz 5 flexiones inclinadas en hasta 3 minutos. Coloca el teléfono de lado, a una distancia segura, para que se vean hombros, codos, caderas y muñecas.",
    duration: "Hasta 3 min",
    points: 20,
    level: "Intermedio",
    camera: "pushups",
    targetCount: 5,
    offset: { lat: 0.0007, lng: 0.0004 },
  },
  {
    id: "saltos-estrella",
    title: "Saltos estrella",
    category: "Agilidad",
    description:
      "Completa 8 saltos abriendo y cerrando brazos y piernas en hasta 1 minuto. Salta solo si el espacio y tu comodidad lo permiten.",
    duration: "Hasta 1 min",
    points: 20,
    level: "Intermedio",
    camera: "jumps",
    targetCount: 8,
    offset: { lat: -0.0006, lng: 0.0004 },
  },
  {
    id: "baile-libre-musical",
    title: "Baile libre con música",
    category: "Música y expresión",
    description:
      "Baila durante 3 minutos con cámara activa. El reloj solo baja cuando hay movimiento (en verde); si te detienes (en rojo), se pausa.",
    duration: "3 min",
    points: 20,
    level: "Suave",
    music: true,
    targetSeconds: 180,
    offset: { lat: 0.0002, lng: -0.0007 },
  },
];

export const specialEventMissions: Mission[] = [
  {
    id: "evento-10-flexiones-camara",
    title: "Evento: 10 flexiones con cámara",
    category: "Evento especial",
    description:
      "Evento desbloqueado por QR. Completa 10 flexiones controladas con cámara para ganar tu insignia animada de evento.",
    duration: "Hasta 5 min",
    points: 50,
    level: "Intermedio",
    camera: "pushups",
    targetCount: 10,
    eventCode: "10-flexiones-camara",
    specialEvent: true,
    badgeKey: "evento-10-flexiones-camara",
    offset: { lat: 0, lng: 0 },
  },
  {
    id: "evento-baile-zamba",
    title: "Evento: Baile con cámara (3 min)",
    category: "Evento especial",
    description:
      "Evento desbloqueado por QR. Baila 3 minutos con cámara activa: el tiempo baja solo cuando hay movimiento (verde).",
    duration: "3 min",
    points: 50,
    level: "Suave",
    music: true,
    targetSeconds: 180,
    eventCode: "baile-zamba",
    specialEvent: true,
    badgeKey: "evento-baile-zamba",
    offset: { lat: 0, lng: 0 },
  },
];

export function getLocalDayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getDailyMusicTrackIndex(date = new Date(), trackCount = 5) {
  if (trackCount < 1) return 0;
  const dayNumber = Math.floor(new Date(`${getLocalDayKey(date)}T00:00:00`).getTime() / 86_400_000);
  return Math.abs(dayNumber) % trackCount;
}

export function missionPosition(center: { lat: number; lng: number }, missionIndex: number) {
  if (missions.length === 0) return { lat: center.lat, lng: center.lng };
  const offset = missions[missionIndex % missions.length].offset;
  return { lat: center.lat + offset.lat, lng: center.lng + offset.lng };
}
