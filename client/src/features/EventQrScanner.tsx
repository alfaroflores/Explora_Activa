import { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, QrCode, X } from "lucide-react";

type BarcodeResult = { rawValue?: string };
type BarcodeDetectorLike = {
  detect: (source: HTMLVideoElement) => Promise<BarcodeResult[]>;
};
type BarcodeDetectorConstructor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

type EventQrScannerProps = {
  onDetected: (value: string) => void;
  onClose: () => void;
};

const OFFICIAL_EVENT_QR_PAYLOADS = [
  {
    code: "baile-zamba",
    label: "QR Evento Baile",
    payload: "https://exploraactiva.app/evento?event=baile-zamba",
  },
  {
    code: "10-flexiones-camara",
    label: "QR Evento Flexiones",
    payload: "https://exploraactiva.app/evento?event=10-flexiones-camara",
  },
];

function getBarcodeDetector() {
  return (globalThis as typeof globalThis & { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector;
}

function buildQrImageUrl(data: string): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=8&data=${encodeURIComponent(data)}`;
}

export default function EventQrScanner({ onDetected, onClose }: EventQrScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frameRef = useRef<number | null>(null);
  const detectedRef = useRef(false);
  const [phase, setPhase] = useState<"idle" | "starting" | "scanning" | "error" | "success">("idle");
  const [message, setMessage] = useState(
    "Escanea un código QR de evento con la cámara o usa uno de los QR generados para validar el evento."
  );

  const stopStream = () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  };

  useEffect(() => () => stopStream(), []);

  const triggerCode = (rawValue: string) => {
    const cleaned = rawValue.trim();
    if (!cleaned || detectedRef.current) return;
    detectedRef.current = true;
    setPhase("success");
    setMessage("QR leído. Validando evento…");
    stopStream();
    onDetected(cleaned);
  };

  const startScanner = async () => {
    const Detector = getBarcodeDetector();
    if (!Detector) {
      setPhase("error");
      setMessage("Este navegador no admite escaneo QR con cámara. Usa uno de los QR generados de abajo.");
      return;
    }
    if (!window.isSecureContext && !["localhost", "127.0.0.1"].includes(window.location.hostname)) {
      setPhase("error");
      setMessage("El escáner con cámara requiere HTTPS. Usa uno de los QR generados de abajo.");
      return;
    }
    setPhase("starting");
    setMessage("Solicitando permiso de cámara…");
    detectedRef.current = false;
    try {
      const stream = await navigator.mediaDevices?.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      if (!stream) throw new Error("Este navegador no ofrece acceso a la cámara.");
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) throw new Error("No se pudo preparar la vista de cámara.");
      video.srcObject = stream;
      await video.play();
      const detector = new Detector({ formats: ["qr_code"] });
      setPhase("scanning");
      setMessage("Apunta al código QR del evento.");

      const scan = async () => {
        if (
          detectedRef.current ||
          !videoRef.current ||
          videoRef.current.readyState < HTMLMediaElement.HAVE_CURRENT_DATA
        ) {
          if (!detectedRef.current) frameRef.current = requestAnimationFrame(() => void scan());
          return;
        }
        try {
          const [result] = await detector.detect(videoRef.current);
          if (result?.rawValue) {
            triggerCode(result.rawValue);
            return;
          }
        } catch {
          // Continuar con el siguiente cuadro
        }
        frameRef.current = requestAnimationFrame(() => void scan());
      };
      frameRef.current = requestAnimationFrame(() => void scan());
    } catch (error) {
      stopStream();
      setPhase("error");
      setMessage(
        error instanceof Error
          ? `${error.message} Puedes escanear o usar uno de los QR generados abajo.`
          : "No se pudo iniciar la cámara."
      );
    }
  };

  return (
    <div className="ea-modal-backdrop" role="presentation" onClick={onClose}>
      <section
        className="ea-modal max-w-xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-qr-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3">
          <div>
            <span className="ea-kicker">Acceso exclusivo por QR</span>
            <h2 id="event-qr-title" className="font-display mt-1 text-2xl font-black text-[#194b3c]">
              Escanear QR de evento
            </h2>
          </div>
          <button
            type="button"
            className="ea-button ea-button-soft !p-2"
            onClick={() => {
              stopStream();
              onClose();
            }}
            aria-label="Cerrar escáner"
          >
            <X size={18} />
          </button>
        </header>

        <div className="mt-4 overflow-hidden rounded-xl bg-[#182c23]">
          <video
            ref={videoRef}
            className={`ea-camera-frame ${phase === "scanning" ? "" : "hidden"}`}
            autoPlay
            playsInline
            muted
            aria-label="Vista previa de cámara para escanear QR"
          />
          {phase !== "scanning" && (
            <div className="flex aspect-video items-center justify-center px-5 text-center text-sm text-white/80">
              {phase === "success" ? "QR leído" : "Activa la cámara o usa un QR de evento válido"}
            </div>
          )}
        </div>

        <p className="mt-3 flex items-start gap-2 text-sm font-semibold text-[#53685b]" role="status" aria-live="polite">
          <QrCode size={18} className="mt-0.5 shrink-0 text-[#21866b]" />
          <span>{message}</span>
        </p>

        <div className="mt-4 flex flex-wrap gap-3">
          {(phase === "idle" || phase === "error") && (
            <button type="button" onClick={() => void startScanner()} className="ea-button ea-button-primary">
              <Camera size={16} />
              {phase === "error" ? "Reintentar cámara" : "Iniciar cámara QR"}
            </button>
          )}
          {phase === "success" && (
            <span className="ea-button ea-button-soft">
              <CheckCircle2 size={16} />
              QR leído
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              stopStream();
              onClose();
            }}
            className="ea-button ea-button-soft"
          >
            Cerrar
          </button>
        </div>

        <div className="mt-5 rounded-2xl border border-[#e3eadc] bg-[#fafcf7] p-3.5">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#194b3c]">
            Códigos QR válidos de eventos
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {OFFICIAL_EVENT_QR_PAYLOADS.map((qr) => (
              <button
                key={qr.code}
                type="button"
                onClick={() => triggerCode(qr.payload)}
                className="flex flex-col items-center gap-2 rounded-xl border border-[#dce4d4] bg-white p-2.5 text-center transition hover:border-[#21866b] hover:bg-[#f0f5e9]"
              >
                <img
                  src={buildQrImageUrl(qr.payload)}
                  alt={qr.label}
                  className="h-28 w-28 rounded-lg object-contain"
                />
                <span className="text-xs font-extrabold text-[#194b3c]">{qr.label}</span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
