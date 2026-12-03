import { useState, useRef, useEffect, useLayoutEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { HelpCircle } from "lucide-react";

interface InfoHintProps {
  text: string;
  title?: string;
  className?: string;
}

/**
 * Tooltip informativo mate en portal (nunca se recorta por overflow-hidden ni bordes de pantalla).
 */
export function InfoHint({ text, title, className = "" }: InfoHintProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    const tip = tooltipRef.current;
    if (!el || !tip) return;
    const rect = el.getBoundingClientRect();
    const tooltipWidth = 256;
    const margin = 12;
    const gap = 8;
    const tooltipHeight = tip.offsetHeight;

    let left = rect.left + rect.width / 2 - tooltipWidth / 2;
    left = Math.max(margin, Math.min(left, window.innerWidth - tooltipWidth - margin));

    const spaceAbove = rect.top - margin - gap;
    const spaceBelow = window.innerHeight - rect.bottom - margin - gap;
    const below = spaceAbove < tooltipHeight && spaceBelow >= spaceAbove;

    let top = below ? rect.bottom + gap : rect.top - gap - tooltipHeight;
    top = Math.max(margin, Math.min(top, window.innerHeight - tooltipHeight - margin));

    setCoords({ top, left });
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      setCoords(null);
      return;
    }
    updatePosition();
  }, [open, text, title, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const handleScrollOrResize = () => updatePosition();
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    return () => {
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [open, updatePosition]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label={title ? `Ayuda: ${title}` : "Más información"}
        className={`inline-flex items-center justify-center text-slate-500 hover:text-violet-300 focus:text-violet-300 transition-colors outline-none shrink-0 ${className}`}
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>

      {open &&
        createPortal(
          <div
            ref={tooltipRef}
            role="tooltip"
            style={{
              position: "fixed",
              top: coords?.top ?? -9999,
              left: coords?.left ?? -9999,
              width: 256,
              visibility: coords ? "visible" : "hidden",
            }}
            className="z-[1100] pointer-events-none bg-[#14141E] border border-white/15 rounded-xl px-3 py-2.5 shadow-2xl text-left"
          >
            {title && (
              <p className="text-[11px] font-bold text-white mb-1 leading-tight">
                {title}
              </p>
            )}
            <p className="text-[11px] text-slate-300 leading-relaxed">
              {text}
            </p>
          </div>,
          document.body,
        )}
    </>
  );
}

