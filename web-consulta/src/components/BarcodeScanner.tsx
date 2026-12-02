import { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader } from "@zxing/browser";
import { CameraOff, X } from "lucide-react";

interface BarcodeScannerProps {
  onScan: (code: string) => void;
  onClose: () => void;
}

export default function BarcodeScanner({ onScan, onClose }: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const handledRef = useRef(false);

  useEffect(() => {
    let active = true;
    let controls: { stop: () => void } | null = null;
    const reader = new BrowserMultiFormatReader();

    async function start() {
      if (!videoRef.current) return;
      try {
        controls = await reader.decodeFromConstraints(
          {
            video: {
              facingMode: { ideal: "environment" },
            },
          },
          videoRef.current,
          (result) => {
            if (!active || handledRef.current) return;
            if (result) {
              const text = result.getText().trim();
              if (text) {
                handledRef.current = true;
                if (navigator.vibrate) navigator.vibrate(60);
                controls?.stop();
                onScan(text);
              }
            }
          }
        );
      } catch (err) {
        if (!active) return;
        const msg =
          err instanceof Error && err.name === "NotAllowedError"
            ? "Permiso de cámara denegado. Habilita la cámara en tu navegador."
            : "No se pudo abrir la cámara. Verifica que estés en HTTPS y que otro app no la esté usando.";
        setError(msg);
      }
    }

    start();

    return () => {
      active = false;
      controls?.stop();
    };
  }, [onScan]);

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex flex-col">
      <div className="flex items-center justify-between px-4 py-3 bg-[#0D0D13] border-b border-white/10">
        <span className="text-sm font-bold text-white">Escanear código de barras</span>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 transition-colors"
          aria-label="Cerrar escáner"
        >
          <X size={20} />
        </button>
      </div>

      <div className="relative flex-1 flex items-center justify-center overflow-hidden p-4">
        {error ? (
          <div className="glass-card rounded-2xl p-6 max-w-sm text-center flex flex-col items-center gap-3">
            <CameraOff size={36} className="text-rose-400" />
            <p className="text-sm text-slate-200 leading-relaxed">{error}</p>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 px-4 py-2 rounded-xl bg-violet-600 text-white text-sm font-semibold"
            >
              Volver al buscador
            </button>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              className="w-full max-w-md aspect-[3/4] object-cover rounded-2xl border border-white/15 bg-black"
              muted
              playsInline
            />
            {/* Guía visual del área de escaneo */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="w-64 h-36 rounded-2xl border-2 border-violet-400/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] relative">
                <div className="absolute left-3 right-3 top-1/2 h-0.5 bg-amber-400/90 animate-pulse" />
              </div>
            </div>
          </>
        )}
      </div>

      <p className="text-center text-xs text-slate-400 pb-6 px-4">
        Apunta la cámara trasera al código de barras del producto
      </p>
    </div>
  );
}

