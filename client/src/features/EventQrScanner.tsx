import { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, Dumbbell, KeyRound, Music, QrCode, X } from "lucide-react";

type BarcodeResult = { rawValue?: string };
type BarcodeDetectorLike = {
  detect: (source: HTMLVideoElement) => Promise<BarcodeResult[]>;
};
type BarcodeDetectorConstructor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

type EventQrScannerProps = {
  onDetected: (value: string) => void;
  onClose: () => void;
};

function getBarcodeDetector() {
  return (globalThis as typeof globalThis & { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector;
}

export default function EventQrScanner({ onDetected, onClose }: EventQrScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frameRef = useRef<number | null>(null);
  const detectedRef = useRef(false);
  const [phase, setPhase] = useState<"idle" | "starting" | "scanning" | "error" | "success">("idle");
  const [message, setMessage] = useState(
    "Escanea un QR o elige un código independiente para ir directo al evento de baile o al de flexiones."
  );
  const [manualCode, setManualCode] = useState("");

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
    setMessage("Código reconocido. Dirigiendo al evento…");
    stopStream();
    onDetected(cleaned);
  };

  const startScanner = async () => {
    const Detector = getBarcodeDetector();
    if (!Detector) {
      setPhase("error");
      setMessage("Este navegador no admite el escaneo QR nativo. Usa los códigos de baile o flexiones de abajo.");
      return;
    }
    if (!window.isSecureContext && !["localhost", "127.0.0.1"].includes(window.location.hostname)) {
      setPhase("error");
      setMessage("El escáner con cámara requiere HTTPS. Usa los códigos de baile o flexiones de abajo.");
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
          ? `${error.message} Puedes usar los códigos de baile o flexiones abajo.`
          : "No se pudo iniciar la cámara."
      );
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    triggerCode(manualCode);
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
            <span className="ea-kicker">Eventos independientes</span>
            <h2 id="event-qr-title" className="font-display mt-1 text-2xl font-black text-[#194b3c]">
              QR de Baile y QR de Flexiones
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
              {phase === "success" ? "Código leído" : "Cámara en espera"}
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
              Evento reconocido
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
          <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#194b3c]">
            <KeyRound size={14} className="text-[#21866b]" />
            <span>Acceso directo por código de evento</span>
          </div>
          <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => triggerCode("baile-zamba")}
              className="ea-button ea-button-soft !justify-start !px-3 !py-2 text-xs"
            >
              <Music size={15} className="text-[#21866b]" /> QR Solo Baile (`baile-zamba`)
            </button>
            <button
              type="button"
              onClick={() => triggerCode("10-flexiones-camara")}
              className="ea-button ea-button-soft !justify-start !px-3 !py-2 text-xs"
            >
              <Dumbbell size={15} className="text-[#21866b]" /> QR Solo Flexiones (`10-flexiones-camara`)
            </button>
          </div>
          <form onSubmit={handleManualSubmit} className="mt-3 flex gap-2">
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Escribe o pega baile-zamba o 10-flexiones-camara"
              className="w-full rounded-xl border border-[#d6ddd0] bg-white px-3 py-2 text-xs text-[#194b3c] outline-none focus:border-[#21866b]"
            />
            <button type="submit" className="ea-button ea-button-primary shrink-0 !px-3.5 !py-2 text-xs">
              Ir al evento
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
