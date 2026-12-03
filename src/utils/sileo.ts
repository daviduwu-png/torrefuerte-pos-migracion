import { sileo, SileoOptions } from "sileo";

/**
 * Wrapper for Sileo notifications to allow a minimum reading time,
 * auto-dismiss after a while, or dismiss on click/keypress after the reading time.
 */
function showWithDismiss(
  fn: (opts: SileoOptions) => string,
  opts: SileoOptions,
) {
  const duration = opts.duration !== undefined ? opts.duration : 7000;
  const id = fn({ ...opts, duration });

  const graceMs = 4000;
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

function withVariantTheme(
  titleClass: string,
  badgeClass: string,
  buttonClass: string,
  opts: SileoOptions,
): SileoOptions {
  return {
    ...opts,
    styles: {
      ...opts.styles,
      title: `${titleClass} !font-bold !text-sm !tracking-tight ${opts.styles?.title || ""}`.trim(),
      badge: `${badgeClass} !border ${opts.styles?.badge || ""}`.trim(),
      button: `${buttonClass} !font-bold !text-xs !rounded-xl !border !transition-colors ${opts.styles?.button || ""}`.trim(),
    },
  };
}

export const notify = {
  success: (opts: SileoOptions) =>
    showWithDismiss(
      sileo.success,
      withVariantTheme(
        "!text-emerald-300",
        "!bg-emerald-500/15 !text-emerald-300 !border-emerald-500/25",
        "!bg-emerald-600 !text-white !border-emerald-400/30 hover:!bg-emerald-500",
        opts,
      ),
    ),
  error: (opts: SileoOptions) =>
    showWithDismiss(
      sileo.error,
      withVariantTheme(
        "!text-rose-300",
        "!bg-rose-500/15 !text-rose-300 !border-rose-500/25",
        "!bg-rose-600 !text-white !border-rose-400/30 hover:!bg-rose-500",
        opts,
      ),
    ),
  info: (opts: SileoOptions) =>
    showWithDismiss(
      sileo.info,
      withVariantTheme(
        "!text-violet-200",
        "!bg-violet-500/15 !text-violet-300 !border-violet-500/25",
        "!bg-violet-600 !text-white !border-violet-400/30 hover:!bg-violet-500",
        opts,
      ),
    ),
  warning: (opts: SileoOptions) => {
    const coloredOpts = withVariantTheme(
      "!text-amber-300",
      "!bg-amber-500/15 !text-amber-300 !border-amber-500/25",
      "!bg-violet-600 !text-white !border-violet-400/30 hover:!bg-violet-500",
      opts,
    );
    if (opts.button) {
      coloredOpts.duration = opts.duration ?? 15000;
    }
    return showWithDismiss(sileo.warning, coloredOpts);
  },
  dismiss: (id: string) => sileo.dismiss(id),
};
