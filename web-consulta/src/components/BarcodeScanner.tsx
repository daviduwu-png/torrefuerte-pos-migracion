import { useCallback, useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader } from "@zxing/browser";
import { BarcodeFormat, DecodeHintType } from "@zxing/library";
import {
  CameraOff,
  Flashlight,
  FlashlightOff,
  Loader2,
  ScanBarcode,
  SwitchCamera,
  X,
} from "lucide-react";

interface BarcodeScannerProps {
  onScan: (code: string) => void;
  onClose: () => void;
}

interface NativeBarcodeDetector {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
}

interface NativeBarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): NativeBarcodeDetector;
  getSupportedFormats?: () => Promise<string[]>;
}

const NATIVE_FORMATS = [
  "ean_13",
  "ean_8",
  "upc_a",
  "upc_e",
  "code_128",
  "code_39",
  "itf",
  "codabar",
  "qr_code",
];

const ZXING_FORMATS = [
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.UPC_A,
  BarcodeFormat.UPC_E,
  BarcodeFormat.CODE_128,
  BarcodeFormat.CODE_39,
  BarcodeFormat.ITF,
  BarcodeFormat.CODABAR,
  BarcodeFormat.QR_CODE,
];

function playScanBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1480, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
    window.setTimeout(() => ctx.close().catch(() => {}), 200);
  } catch {
    // Audio no disponible o bloqueado por políticas del navegador
  }
}

export default function BarcodeScanner({ onScan, onClose }: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const handledRef = useRef(false);

  const [error, setError] = useState<string | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [cameraIndex, setCameraIndex] = useState(0);
  const [usingNative, setUsingNative] = useState(false);

  const finishScan = useCallback(
    (rawCode: string, stopFn: () => void) => {
      const code = rawCode.trim();
      if (!code || handledRef.current) return;
      handledRef.current = true;
      if (navigator.vibrate) navigator.vibrate(50);
      playScanBeep();
      stopFn();
      onScan(code);
    },
    [onScan],
  );

  // Detectar cámaras disponibles (útil en teléfonos con gran angular / macro / principal)
  useEffect(() => {
    let mounted = true;
    async function loadCameras() {
      try {
        const devices = await navigator.mediaDevices?.enumerateDevices();
        if (!mounted || !devices) return;
        const videoInputs = devices.filter((d) => d.kind === "videoinput");
        setCameras(videoInputs);
      } catch {
        // Ignorar si aún no hay permisos; se actualizará al abrir la cámara
      }
    }
    loadCameras();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    let stream: MediaStream | null = null;
    let zxingControls: { stop: () => void } | null = null;
    let nativeTimer: number | null = null;

    handledRef.current = false;
    setError(null);
    setInitializing(true);
    setTorchOn(false);
    setTorchSupported(false);

    const stopAll = () => {
      if (nativeTimer !== null) {
        window.clearTimeout(nativeTimer);
        nativeTimer = null;
      }
      if (zxingControls) {
        try {
          zxingControls.stop();
        } catch {
          // ignore
        }
        zxingControls = null;
      }
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        stream = null;
      }
      trackRef.current = null;
    };

    async function configureTrackCapabilities(mediaStream: MediaStream) {
      const [videoTrack] = mediaStream.getVideoTracks();
      if (!videoTrack) return;
      trackRef.current = videoTrack;

      const capabilities = (videoTrack.getCapabilities?.() ?? {}) as MediaTrackCapabilities & {
        torch?: boolean;
        focusMode?: string[];
      };

      if (active) {
        setTorchSupported(Boolean(capabilities.torch));
      }

      // Activar enfoque continuo si el hardware lo soporta
      if (Array.isArray(capabilities.focusMode) && capabilities.focusMode.includes("continuous")) {
        try {
          await videoTrack.applyConstraints({
            advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet],
          });
        } catch {
          // Algunos navegadores reportan la capacidad pero rechazan el constraint
        }
      }

      // Refrescar lista de cámaras ya con permiso concedido
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        if (active) {
          const videoInputs = devices.filter((d) => d.kind === "videoinput");
          if (videoInputs.length > 0) setCameras(videoInputs);
        }
      } catch {
        // ignore
      }
    }

    async function start() {
      const videoEl = videoRef.current;
      if (!videoEl) return;

      const selectedDeviceId =
        cameraIndex > 0 && cameras.length > 1
          ? cameras[cameraIndex % cameras.length]?.deviceId
          : undefined;
      const videoConstraints: MediaTrackConstraints = {
        ...(selectedDeviceId
          ? { deviceId: { exact: selectedDeviceId } }
          : { facingMode: { ideal: "environment" } }),
        width: { ideal: 1280 },
        height: { ideal: 720 },
      };

      try {
        // 1. Intentar motor nativo BarcodeDetector (acelerado por hardware en Android Chrome / Edge)
        const NativeDetector = (
          window as unknown as { BarcodeDetector?: NativeBarcodeDetectorConstructor }
        ).BarcodeDetector;

        if (NativeDetector) {
          let formats = NATIVE_FORMATS;
          if (NativeDetector.getSupportedFormats) {
            const supported = await NativeDetector.getSupportedFormats().catch(
              () => [] as string[],
            );
            const filtered = NATIVE_FORMATS.filter((f) => supported.includes(f));
            if (filtered.length > 0) formats = filtered;
          }

          if (formats.length > 0) {
            stream = await navigator.mediaDevices.getUserMedia({
              video: videoConstraints,
              audio: false,
            });
            if (!active) {
              stopAll();
              return;
            }

            videoEl.srcObject = stream;
            await videoEl.play();
            await configureTrackCapabilities(stream);
            if (!active) {
              stopAll();
              return;
            }

            setUsingNative(true);
            setInitializing(false);

            const detector = new NativeDetector({ formats });
            const detectLoop = async () => {
              if (!active || handledRef.current) return;
              if (videoEl.readyState >= 2) {
                try {
                  const barcodes = await detector.detect(videoEl);
                  const found = barcodes.find((b) => b.rawValue && b.rawValue.trim().length > 0);
                  if (found?.rawValue) {
                    finishScan(found.rawValue, stopAll);
                    return;
                  }
                } catch {
                  // Frame puntual fallido, reintentar en el siguiente ciclo
                }
              }
              nativeTimer = window.setTimeout(detectLoop, 100);
            };
            detectLoop();
            return;
          }
        }

        // 2. Fallback optimizado con @zxing/browser (iOS Safari, Firefox, escritorio)
        const hints = new Map();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, ZXING_FORMATS);
        hints.set(DecodeHintType.TRY_HARDER, true);

        const reader = new BrowserMultiFormatReader(hints, {
          delayBetweenScanAttempts: 120,
          delayBetweenScanSuccess: 500,
        });

        setUsingNative(false);
        zxingControls = await reader.decodeFromConstraints(
          { video: videoConstraints, audio: false },
          videoEl,
          (result) => {
            if (!active || handledRef.current) return;
            if (result) {
              finishScan(result.getText(), stopAll);
            }
          },
        );

        if (!active) {
          stopAll();
          return;
        }

        if (videoEl.srcObject instanceof MediaStream) {
          stream = videoEl.srcObject;
          await configureTrackCapabilities(stream);
        }
        if (active) setInitializing(false);
      } catch (err) {
        if (!active) return;
        setInitializing(false);
        const msg =
          err instanceof Error && err.name === "NotAllowedError"
            ? "Permiso de cámara denegado. Habilita la cámara en la configuración de tu navegador."
            : "No se pudo abrir la cámara. Verifica que estés en HTTPS y que otra aplicación no la esté usando.";
        setError(msg);
      }
    }

    start();

    return () => {
      active = false;
      stopAll();
    };
  }, [cameraIndex, finishScan]);

  async function toggleTorch() {
    const track = trackRef.current;
    if (!track || !torchSupported) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  }

  function handleSwitchCamera() {
    if (cameras.length <= 1) return;
    setCameraIndex((prev) => (prev + 1) % cameras.length);
  }

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col h-[100dvh]">
      {/* Barra superior del escáner */}
      <div className="flex items-center justify-between gap-2 px-4 py-3 bg-[#0D0D13]/95 backdrop-blur-md border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <ScanBarcode size={18} className="text-violet-400 shrink-0" />
          <span className="text-sm font-bold text-white truncate">Escanear código de barras</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {torchSupported && !error && (
            <button
              type="button"
              onClick={toggleTorch}
              className={`p-2 rounded-xl border transition-colors ${
                torchOn
                  ? "bg-amber-500/20 border-amber-400/40 text-amber-300"
                  : "bg-white/10 border-white/10 hover:bg-white/15 text-slate-200"
              }`}
              aria-label={torchOn ? "Apagar linterna" : "Encender linterna"}
              title={torchOn ? "Apagar linterna" : "Encender linterna"}
            >
              {torchOn ? <FlashlightOff size={18} /> : <Flashlight size={18} />}
            </button>
          )}

          {cameras.length > 1 && !error && (
            <button
              type="button"
              onClick={handleSwitchCamera}
              className="p-2 rounded-xl bg-white/10 border border-white/10 hover:bg-white/15 text-slate-200 transition-colors"
              aria-label="Cambiar cámara"
              title="Cambiar cámara"
            >
              <SwitchCamera size={18} />
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 border border-white/10 hover:bg-white/20 text-slate-200 transition-colors"
            aria-label="Cerrar escáner"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Área de cámara responsiva */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden bg-black">
        {error ? (
          <div className="glass-card rounded-2xl p-6 max-w-sm mx-4 text-center flex flex-col items-center gap-3">
            <CameraOff size={36} className="text-rose-400" />
            <p className="text-sm text-slate-200 leading-relaxed">{error}</p>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors"
            >
              Volver al buscador
            </button>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              className="w-full h-full object-cover"
              muted
              playsInline
              autoPlay
            />

            {initializing && (
              <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center gap-2.5 text-slate-300 text-xs">
                <Loader2 size={24} className="animate-spin text-violet-400" />
                <span>Iniciando cámara...</span>
              </div>
            )}

            {/* Guía visual responsiva del área de escaneo */}
            {!initializing && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
                <div className="w-[min(84vw,340px)] h-[min(32vh,168px)] rounded-2xl border border-white/20 shadow-[0_0_0_9999px_rgba(0,0,0,0.52)] relative overflow-hidden">
                  {/* Esquinas de mira */}
                  <span className="absolute top-0 left-0 w-6 h-6 border-t-[3px] border-l-[3px] border-violet-400 rounded-tl-xl" />
                  <span className="absolute top-0 right-0 w-6 h-6 border-t-[3px] border-r-[3px] border-violet-400 rounded-tr-xl" />
                  <span className="absolute bottom-0 left-0 w-6 h-6 border-b-[3px] border-l-[3px] border-violet-400 rounded-bl-xl" />
                  <span className="absolute bottom-0 right-0 w-6 h-6 border-b-[3px] border-r-[3px] border-violet-400 rounded-br-xl" />

                  {/* Línea láser animada */}
                  <div className="absolute left-3 right-3 top-1/2 h-0.5 bg-amber-400/90 shadow-[0_0_10px_rgba(251,191,36,0.85)] animate-scan-line" />
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Pie con instrucción */}
      <div className="px-4 py-3.5 bg-[#0D0D13]/95 border-t border-white/10 flex items-center justify-center gap-2 text-center shrink-0">
        <p className="text-xs text-slate-400">
          Centra el código de barras dentro del recuadro
          {usingNative ? " · Detección rápida activa" : ""}
        </p>
      </div>
    </div>
  );
}
