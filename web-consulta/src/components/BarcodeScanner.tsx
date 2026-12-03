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

type FacingMode = "environment" | "user";

async function acquireCameraStream(
  targetFacing: FacingMode,
  previousDeviceId: string | null,
): Promise<MediaStream> {
  const baseResolution = { width: { ideal: 1280 }, height: { ideal: 720 } };

  // 1. Intentar facingMode exacto (cambia limpiamente entre trasera principal y frontal en móviles)
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { exact: targetFacing }, ...baseResolution },
      audio: false,
    });
  } catch {
    // Algunos equipos de escritorio o navegadores no soportan facingMode exacto
  }

  // 2. Buscar por etiqueta/deviceId distinto al actual
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const videoInputs = devices.filter((d) => d.kind === "videoinput" && d.deviceId);
    const pattern =
      targetFacing === "user"
        ? /front|user|selfie|frontal|facetime/i
        : /back|rear|environment|trasera|main/i;

    const byLabel = videoInputs.find(
      (d) => pattern.test(d.label) && d.deviceId !== previousDeviceId,
    );
    const fallbackOther = videoInputs.find((d) => d.deviceId !== previousDeviceId);
    const chosen = byLabel ?? fallbackOther;

    if (chosen) {
      return await navigator.mediaDevices.getUserMedia({
        video: { deviceId: { exact: chosen.deviceId }, ...baseResolution },
        audio: false,
      });
    }
  } catch {
    // Continuar con fallback ideal
  }

  // 3. Fallback final: facingMode ideal
  return navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: targetFacing }, ...baseResolution },
    audio: false,
  });
}

export default function BarcodeScanner({ onScan, onClose }: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const activeDeviceIdRef = useRef<string | null>(null);
  const handledRef = useRef(false);

  const [error, setError] = useState<string | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [facingMode, setFacingMode] = useState<FacingMode>("environment");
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

  // Detectar si hay más de una cámara disponible
  useEffect(() => {
    let mounted = true;
    async function loadCameras() {
      try {
        const devices = await navigator.mediaDevices?.enumerateDevices();
        if (!mounted || !devices) return;
        const videoInputs = devices.filter((d) => d.kind === "videoinput");
        setHasMultipleCameras(videoInputs.length > 1);
      } catch {
        // Se volverá a comprobar cuando se conceda el permiso de cámara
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
    let scanTimer: number | null = null;

    handledRef.current = false;
    setError(null);
    setInitializing(true);
    setTorchOn(false);
    setTorchSupported(false);

    const stopAll = () => {
      if (scanTimer !== null) {
        window.clearTimeout(scanTimer);
        scanTimer = null;
      }
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        stream = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      trackRef.current = null;
    };

    async function configureTrackCapabilities(mediaStream: MediaStream) {
      const [videoTrack] = mediaStream.getVideoTracks();
      if (!videoTrack) return;
      trackRef.current = videoTrack;
      activeDeviceIdRef.current = videoTrack.getSettings?.().deviceId ?? null;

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

      // Refrescar cantidad de cámaras ya con permiso concedido
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        if (active) {
          const videoInputs = devices.filter((d) => d.kind === "videoinput");
          setHasMultipleCameras(videoInputs.length > 1);
        }
      } catch {
        // ignore
      }
    }

    async function start() {
      const videoEl = videoRef.current;
      if (!videoEl) return;

      try {
        stream = await acquireCameraStream(facingMode, activeDeviceIdRef.current);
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

        // Preparar BarcodeDetector nativo (si el navegador lo soporta)
        const NativeDetector = (
          window as unknown as { BarcodeDetector?: NativeBarcodeDetectorConstructor }
        ).BarcodeDetector;

        let nativeDetector: NativeBarcodeDetector | null = null;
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
            nativeDetector = new NativeDetector({ formats });
          }
        }

        // Preparar ZXing (usado como fallback universal y como refuerzo en cámara frontal)
        const hints = new Map();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, ZXING_FORMATS);
        hints.set(DecodeHintType.TRY_HARDER, true);
        const zxingReader = new BrowserMultiFormatReader(hints);

        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });

        const isFrontCamera = facingMode === "user";
        setUsingNative(Boolean(nativeDetector) && !isFrontCamera);
        setInitializing(false);

        let tick = 0;
        const scanLoop = async () => {
          if (!active || handledRef.current) return;

          if (videoEl.readyState >= 2 && videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
            // 1) Cámara trasera con BarcodeDetector nativo: lectura directa acelerada por hardware
            if (nativeDetector && !isFrontCamera) {
              try {
                const barcodes = await nativeDetector.detect(videoEl);
                const found = barcodes.find((b) => b.rawValue && b.rawValue.trim().length > 0);
                if (found?.rawValue) {
                  finishScan(found.rawValue, stopAll);
                  return;
                }
              } catch {
                // Reintentar en el siguiente frame
              }
            } else if (ctx) {
              // 2) Cámara frontal o navegadores sin BarcodeDetector:
              //    captura en canvas (alternando frame normal y espejado en cámara frontal)
              //    y prueba tanto BarcodeDetector como ZXing TRY_HARDER.
              const maxW = 960;
              const scale = Math.min(1, maxW / videoEl.videoWidth);
              const w = Math.max(1, Math.round(videoEl.videoWidth * scale));
              const h = Math.max(1, Math.round(videoEl.videoHeight * scale));
              if (canvas.width !== w || canvas.height !== h) {
                canvas.width = w;
                canvas.height = h;
              }

              const flipHorizontal = isFrontCamera && tick % 2 === 1;
              ctx.save();
              if (flipHorizontal) {
                ctx.translate(w, 0);
                ctx.scale(-1, 1);
              }
              ctx.drawImage(videoEl, 0, 0, w, h);
              ctx.restore();

              if (nativeDetector) {
                try {
                  const barcodes = await nativeDetector.detect(canvas);
                  const found = barcodes.find((b) => b.rawValue && b.rawValue.trim().length > 0);
                  if (found?.rawValue) {
                    finishScan(found.rawValue, stopAll);
                    return;
                  }
                } catch {
                  // Continuar con ZXing
                }
              }

              try {
                const result = zxingReader.decodeFromCanvas(canvas);
                if (result?.getText()) {
                  finishScan(result.getText(), stopAll);
                  return;
                }
              } catch {
                // Sin código detectado en este frame
              }
            }
          }

          tick += 1;
          scanTimer = window.setTimeout(scanLoop, isFrontCamera ? 140 : 100);
        };

        scanLoop();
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
  }, [facingMode, finishScan]);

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
    if (!hasMultipleCameras) return;
    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"));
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

          {hasMultipleCameras && !error && (
            <button
              type="button"
              onClick={handleSwitchCamera}
              className="px-2.5 py-2 rounded-xl bg-white/10 border border-white/10 hover:bg-white/15 text-slate-200 transition-colors inline-flex items-center gap-1.5 text-xs font-semibold"
              aria-label={
                facingMode === "environment"
                  ? "Cambiar a cámara frontal"
                  : "Cambiar a cámara trasera"
              }
              title={
                facingMode === "environment"
                  ? "Cambiar a cámara frontal"
                  : "Cambiar a cámara trasera"
              }
            >
              <SwitchCamera size={18} />
              <span className="hidden xs:inline sm:inline">
                {facingMode === "environment" ? "Frontal" : "Trasera"}
              </span>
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
              className={`w-full h-full object-cover ${facingMode === "user" ? "-scale-x-100" : ""}`}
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
