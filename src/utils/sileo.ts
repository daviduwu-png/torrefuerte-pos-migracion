import { sileo, SileoOptions } from "sileo";

/**
 * Wrapper for Sileo notifications to allow a minimum reading time,
 * auto-dismiss after a while, or dismiss on click/keypress after the reading time.
 */
function showWithDismiss(
  fn: (opts: SileoOptions) => string,
  opts: SileoOptions,
) {
  // Por defecto dura 10 segundos
  const duration = opts.duration !== undefined ? opts.duration : 10000;
  const id = fn({ ...opts, duration });

  // Si la duracion es <= 5s o tiene boton interactivo, dejamos que Sileo gestione su cierre sin interferir
  const graceMs = 5000;
  if ((duration !== null && duration <= graceMs) || opts.button) {
    return id;
  }

  let listenersAttached = false;
  let graceTimer: ReturnType<typeof setTimeout> | null = null;
  let cleanupTimer: ReturnType<typeof setTimeout> | null = null;

  const removeListeners = () => {
    if (graceTimer) {
      clearTimeout(graceTimer);
      graceTimer = null;
    }
    if (cleanupTimer) {
      clearTimeout(cleanupTimer);
      cleanupTimer = null;
    }
    if (listenersAttached) {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onMouseDown);
      listenersAttached = false;
    }
  };

  const onKeyDown = () => {
    sileo.dismiss(id);
    removeListeners();
  };

  const onMouseDown = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    // No cerrar prematuramente si el usuario hizo clic dentro del propio toast de Sileo
    if (target && target.closest("[data-sileo-viewport]")) {
      return;
    }
    sileo.dismiss(id);
    removeListeners();
  };

  graceTimer = setTimeout(() => {
    listenersAttached = true;
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onMouseDown);
  }, graceMs);

  if (duration !== null) {
    cleanupTimer = setTimeout(() => {
      removeListeners();
    }, duration + 100);
  }

  return id;
}

function withTitleColor(colorClass: string, opts: SileoOptions): SileoOptions {
  return {
    ...opts,
    styles: {
      ...opts.styles,
      title: `${colorClass} !font-bold !text-xl ${opts.styles?.title || ""}`.trim(),
    },
  };
}

export const notify = {
  success: (opts: SileoOptions) =>
    showWithDismiss(sileo.success, withTitleColor("!text-emerald-500", opts)),
  error: (opts: SileoOptions) =>
    showWithDismiss(sileo.error, withTitleColor("!text-red-500", opts)),
  info: (opts: SileoOptions) =>
    showWithDismiss(sileo.info, withTitleColor("!text-blue-500", opts)),
  warning: (opts: SileoOptions) => {
    const coloredOpts = withTitleColor("!text-amber-500", opts);
    if (opts.button) {
      coloredOpts.duration = opts.duration ?? 15000;
    }
    return showWithDismiss(sileo.warning, coloredOpts);
  },
  dismiss: (id: string) => sileo.dismiss(id),
};
