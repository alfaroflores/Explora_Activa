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
  offset: { lat: number; lng: number };
};

export const missions: Mission[] = [
  {
    id: "equilibrio-explorador",
    title: "Equilibrio explorador",
    category: "Coordinación",
    description: "Levanta un pie y extiende los brazos a los lados durante 5 segundos. Si pierdes la postura, el cronómetro se pausa y continúa cuando la recuperes.",
    duration: "5 segundos",
    points: 20,
    level: "Suave",
    camera: "balance",
    targetSeconds: 5,
    offset: { lat: 0.0014, lng: 0.0011 },
  },
  {
    id: "circuito-conos",
    title: "Circuito de conos",
    category: "Agilidad",
    description: "Recorre un zigzag corto entre marcas en una zona despejada. Puedes usar botellas o conos como señales.",
    duration: "3 min",
    points: 20,
    level: "Intermedio",
    qr: true,
    offset: { lat: -0.0011, lng: 0.0018 },
  },
  {
    id: "sentadillas-suaves",
    title: "Sentadillas suaves",
    category: "Fuerza y control",
    description: "Completa 5 sentadillas cómodas en aproximadamente 2 minutos. La cámara cuenta cada bajada y subida; no fuerces el rango de movimiento.",
    duration: "Hasta 2 min",
    points: 20,
    level: "Suave",
    camera: "squats",
    targetCount: 5,
    offset: { lat: 0.001, lng: -0.0014 },
  },
  {
    id: "paseo-verde",
    title: "Paseo de descubrimiento",
    category: "Caminata",
    description: "Camina durante 8 minutos por un lugar seguro y a un ritmo que te resulte cómodo.",
    duration: "8 min",
    points: 25,
    level: "Suave",
    offset: { lat: -0.0018, lng: -0.001 },
  },
  {
    id: "flexiones-exploradoras",
    title: "Flexiones exploradoras",
    category: "Fuerza y control",
    description: "Haz 5 flexiones inclinadas en hasta 3 minutos. Coloca el teléfono de lado, a una distancia segura, para que se vean hombros, codos, caderas y muñecas. También puedes hacerlas contra una pared.",
    duration: "Hasta 3 min",
    points: 20,
    level: "Intermedio",
    camera: "pushups",
    targetCount: 5,
    offset: { lat: 0.002, lng: 0.0005 },
  },
  {
    id: "saltos-estrella",
    title: "Saltos estrella",
    category: "Agilidad",
    description: "Completa 8 saltos abriendo y cerrando brazos y piernas en hasta 1 minuto. Salta solo si el espacio y tu comodidad lo permiten; puedes dar pasos laterales en vez de saltar.",
    duration: "Hasta 1 min",
    points: 20,
    level: "Intermedio",
    camera: "jumps",
    targetCount: 8,
    offset: { lat: -0.002, lng: 0.0004 },
  },
  {
    id: "baile-libre-musical",
    title: "Baile libre con música",
    category: "Música y expresión",
    description: "Muévete a tu manera durante 2 minutos. Al iniciar, la misión reproduce al azar una de las dos pistas de YouTube que compartiste; si el navegador bloquea el inicio automático, pulsa reproducir en el video.",
    duration: "2 min",
    points: 20,
    level: "Suave",
    music: true,
    targetSeconds: 120,
    offset: { lat: 0.0001, lng: -0.0021 },
  },
];

export const specialEventMissions: Mission[] = [
  {
    id: "evento-10-flexiones-camara",
    title: "10 flexiones con cámara",
    category: "Misión especial",
    description: "Completa 10 flexiones controladas con CameraCoach. Coloca el teléfono de lado y deja todo el cuerpo dentro del encuadre.",
    duration: "Hasta 5 min",
    points: 40,
    level: "Intermedio",
    camera: "pushups",
    targetCount: 10,
    eventCode: "flexiones-camara",
    specialEvent: true,
    offset: { lat: 0, lng: 0 },
  },
];

export function getLocalDayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getDailyMusicTrackIndex(date = new Date(), trackCount = 2) {
  if (trackCount < 1) return 0;
  const dayNumber = Math.floor(new Date(`${getLocalDayKey(date)}T00:00:00`).getTime() / 86_400_000);
  return Math.abs(dayNumber) % trackCount;
}

export function missionPosition(
  center: { lat: number; lng: number },
  missionIndex: number,
) {
  const offset = missions[missionIndex % missions.length].offset;
  return { lat: center.lat + offset.lat, lng: center.lng + offset.lng };
}
