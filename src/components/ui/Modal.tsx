import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

export type ModalSize =
  | "sm"
  | "md"
  | "lg"
  | "xl"
  | "2xl"
  | "3xl"
  | "4xl"
  | "5xl";

const SIZE_CLASSES: Record<ModalSize, string> = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-xl",
  "2xl": "max-w-2xl",
  "3xl": "max-w-3xl",
  "4xl": "max-w-4xl",
  "5xl": "max-w-5xl",
};

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  headerRight?: React.ReactNode;
  footer?: React.ReactNode;
  footerLeft?: React.ReactNode;
  size?: ModalSize;
  closeOnBackdrop?: boolean;
  closeOnEsc?: boolean;
  accentBar?: boolean;
  bodyClassName?: string;
  children: React.ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  icon,
  headerRight,
  footer,
  footerLeft,
  size = "lg",
  closeOnBackdrop = true,
  closeOnEsc = true,
  accentBar = true,
  bodyClassName = "p-4 sm:p-6",
  children,
}: ModalProps) {
  useEffect(() => {
    if (!open || !closeOnEsc) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (
          document.querySelector("[data-ui-portal]") ||
          document.querySelector(".swal2-container")
        ) {
          return;
        }
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, closeOnEsc, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      onClick={() => {
        if (closeOnBackdrop) onClose();
      }}
      className="fixed inset-0 z-[900] flex items-center justify-center bg-black/80 p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        className={`bg-[#0E0E15] w-full ${SIZE_CLASSES[size]} max-h-[92vh] rounded-2xl shadow-2xl border border-white/12 flex flex-col overflow-hidden`}
      >
        {accentBar && (
          <div className="h-1 w-full bg-violet-600/85 shrink-0" />
        )}

        {(title || icon || headerRight) && (
          <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#0A0A10] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {icon && <div className="shrink-0">{icon}</div>}
              <div className="min-w-0">
                {title && (
                  <h2 className="text-base sm:text-lg font-bold text-white tracking-tight truncate">
                    {title}
                  </h2>
                )}
                {subtitle && (
                  <p className="text-xs text-slate-400 mt-0.5 truncate">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {headerRight}
              <button
                type="button"
                onClick={onClose}
                title="Cerrar (Esc)"
                aria-label="Cerrar"
                className="p-2 rounded-xl bg-white/[0.05] hover:bg-rose-500/15 text-slate-400 hover:text-rose-300 border border-white/10 hover:border-rose-500/30 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <div
          className={`overflow-y-auto custom-scrollbar flex-1 min-h-0 ${bodyClassName}`}
        >
          {children}
        </div>

        {(footer || footerLeft) && (
          <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#0A0A10] border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3 shrink-0">
            {footerLeft ? <div className="min-w-0">{footerLeft}</div> : <div />}
            <div className="flex flex-wrap items-center justify-end gap-2.5 ml-auto">
              {footer}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
