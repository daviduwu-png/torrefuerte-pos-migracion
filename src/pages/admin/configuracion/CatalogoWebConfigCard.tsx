import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  CloudUpload,
  Copy,
  DatabaseBackup,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Link2,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Shuffle,
  Smartphone,
  User,
  UserCheck,
  UserCog,
  UserX,
  Zap,
} from "lucide-react";
import { api } from "../../../api/tauri";
import { notify } from "../../../utils/sileo";

type SectionTab = "conexion" | "publicacion" | "vendedores";

interface LastPublishStats {
  productos: number;
  eliminados: number;
  lotes: number;
  completo: boolean;
}

const DEBOUNCE_PRESETS = [
  { secs: 60, label: "60s", hint: "Rápido" },
  { secs: 90, label: "90s", hint: "Balanceado" },
  { secs: 120, label: "120s", hint: "Moderado" },
  { secs: 180, label: "180s", hint: "Ahorro" },
] as const;

export function CatalogoWebConfigCard() {
  const [activeSection, setActiveSection] = useState<SectionTab>("conexion");

  // Configuración persistida
  const [enabled, setEnabled] = useState(false);
  const [endpoint, setEndpoint] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [hasApiKey, setHasApiKey] = useState(false);
  const [debounceSecs, setDebounceSecs] = useState(90);
  const [lastSync, setLastSync] = useState("");
  const [initialSnapshot, setInitialSnapshot] = useState({
    enabled: false,
    endpoint: "",
    debounceSecs: 90,
  });

  // Estados UI
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishingMode, setPublishingMode] = useState<"incremental" | "full" | null>(null);
  const [confirmFullSync, setConfirmFullSync] = useState(false);
  const [lastStats, setLastStats] = useState<LastPublishStats | null>(null);
  const [showApiKey, setShowApiKey] = useState(false);

  // Gestión de vendedores
  const [vendedorUsuario, setVendedorUsuario] = useState("");
  const [vendedorNombre, setVendedorNombre] = useState("");
  const [vendedorPin, setVendedorPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [pinCopied, setPinCopied] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [vendedorLoading, setVendedorLoading] = useState(false);

  useEffect(() => {
    cargar();
  }, []);

  async function cargar() {
    setLoading(true);
    try {
      const res = await api.obtenerConfigCatalogoWeb();
      if (res.success && res.data) {
        setEnabled(res.data.enabled);
        setEndpoint(res.data.endpoint);
        setHasApiKey(res.data.has_api_key);
        setDebounceSecs(res.data.debounce_secs);
        setLastSync(res.data.last_sync);
        setInitialSnapshot({
          enabled: res.data.enabled,
          endpoint: res.data.endpoint,
          debounceSecs: res.data.debounce_secs,
        });
      }
    } catch (err) {
      console.error("Error al cargar config de catálogo web", err);
    } finally {
      setLoading(false);
    }
  }

  const isConfigured = useMemo(
    () => Boolean(endpoint.trim()) && (hasApiKey || Boolean(apiKey.trim())),
    [endpoint, hasApiKey, apiKey],
  );

  const hasUnsavedChanges = useMemo(
    () =>
      enabled !== initialSnapshot.enabled ||
      endpoint.trim() !== initialSnapshot.endpoint.trim() ||
      debounceSecs !== initialSnapshot.debounceSecs ||
      apiKey.trim().length > 0,
    [enabled, endpoint, debounceSecs, apiKey, initialSnapshot],
  );

  const endpointValid = useMemo(() => {
    const trimmed = endpoint.trim();
    if (!trimmed) return true;
    return /^https?:\/\/.+/i.test(trimmed);
  }, [endpoint]);

  async function handleGuardar() {
    if (endpoint.trim() && !endpointValid) {
      notify.error({
        title: "URL inválida",
        description: "La URL del Worker debe comenzar con https://",
      });
      return;
    }

    setSaving(true);
    try {
      const clampedDebounce = Math.min(180, Math.max(60, Number(debounceSecs) || 90));
      const res = await api.guardarConfigCatalogoWeb({
        enabled,
        endpoint: endpoint.trim(),
        apiKey: apiKey.trim() || null,
        debounceSecs: clampedDebounce,
      });
      if (res.success && res.data) {
        setHasApiKey(res.data.has_api_key);
        setEndpoint(res.data.endpoint);
        setDebounceSecs(res.data.debounce_secs);
        setEnabled(res.data.enabled);
        setApiKey("");
        setInitialSnapshot({
          enabled: res.data.enabled,
          endpoint: res.data.endpoint,
          debounceSecs: res.data.debounce_secs,
        });
        notify.success({ title: "Catálogo Web", description: res.message });
      } else {
        notify.error({ title: "Error", description: res.message });
      }
    } catch {
      notify.error({ title: "Error", description: "No se pudo guardar la configuración." });
    } finally {
      setSaving(false);
    }
  }

  async function handlePublicar(completo: boolean) {
    setConfirmFullSync(false);
    setPublishingMode(completo ? "full" : "incremental");
    try {
      const res = await api.publicarCatalogo(completo);
      if (res.success && res.data) {
        setLastSync(res.data.ultimo_sync);
        setLastStats({
          productos: res.data.productos_enviados,
          eliminados: res.data.eliminados_enviados,
          lotes: res.data.lotes_enviados,
          completo: res.data.completo,
        });
        notify.success({ title: "Publicación exitosa", description: res.message });
      } else {
        notify.error({ title: "Error al publicar", description: res.message });
      }
    } catch {
      notify.error({ title: "Error", description: "Fallo inesperado al publicar catálogo." });
    } finally {
      setPublishingMode(null);
    }
  }

  function generarPinAleatorio() {
    const array = new Uint32Array(1);
    window.crypto.getRandomValues(array);
    const pin = String(array[0] % 1_000_000).padStart(6, "0");
    setVendedorPin(pin);
    setShowPin(true);
    setPinCopied(false);
  }

  async function copiarPin() {
    if (!vendedorPin) return;
    try {
      await navigator.clipboard.writeText(vendedorPin);
      setPinCopied(true);
      window.setTimeout(() => setPinCopied(false), 1800);
    } catch {
      // Clipboard no disponible
    }
  }

  async function handleAdminVendedor(accion: "guardar" | "revocar") {
    const usuario = vendedorUsuario.trim();
    if (!usuario) {
      notify.error({ title: "Falta usuario", description: "Ingresa el usuario del vendedor." });
      return;
    }
    if (accion === "guardar" && vendedorPin.trim() && !/^\d{6}$/.test(vendedorPin.trim())) {
      notify.error({
        title: "PIN inválido",
        description: "El PIN debe tener exactamente 6 dígitos numéricos.",
      });
      return;
    }

    setConfirmRevoke(false);
    setVendedorLoading(true);
    try {
      const res = await api.administrarVendedorWeb(
        accion === "revocar"
          ? { usuario, activo: false, revocar_sesiones: true }
          : {
              usuario,
              nombre: vendedorNombre.trim() || null,
              pin: vendedorPin.trim() || null,
              activo: true,
            },
      );
      if (res.success) {
        notify.success({
          title: accion === "revocar" ? "Acceso revocado" : "Vendedor actualizado",
          description:
            accion === "revocar"
              ? `Se desactivó '${usuario}' y se cerraron sus sesiones activas.`
              : `Vendedor '${usuario}' guardado correctamente en Cloudflare D1.`,
        });
        setVendedorPin("");
        setShowPin(false);
      } else {
        notify.error({ title: "Error", description: res.message });
      }
    } catch {
      notify.error({ title: "Error", description: "No se pudo contactar al Worker." });
    } finally {
      setVendedorLoading(false);
    }
  }

  const statusMeta = !isConfigured
    ? {
        label: "Pendiente de configurar",
        dotClass: "bg-amber-400",
        pillClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
      }
    : enabled
      ? {
          label: "Sincronización automática activa",
          dotClass: "bg-emerald-400 animate-pulse",
          pillClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
        }
      : {
          label: "Listo (solo publicación manual)",
          dotClass: "bg-sky-400",
          pillClass: "bg-sky-500/15 text-sky-300 border-sky-500/30",
        };

  return (
    <section className="bg-[#14141E] rounded-xl border border-white/[0.08] lg:col-span-2 flex flex-col overflow-hidden">
      {/* Encabezado principal con estado en vivo */}
      <div className="p-4 sm:p-5 border-b border-white/[0.07] flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0">
              <Smartphone size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-white tracking-tight">
                  Portal Catálogo Web Móvil
                </h3>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusMeta.pillClass}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                  {statusMeta.label}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                Publica precios públicos, mayoreo y stock hacia Cloudflare D1 para consulta rápida de vendedores (solo lectura).
              </p>
            </div>
          </div>

          {hasUnsavedChanges && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-violet-500/15 border border-violet-500/30 text-[11px] font-semibold text-violet-300">
              <AlertTriangle size={12} />
              Cambios sin guardar
            </span>
          )}
        </div>

        {/* Navegación segmentada interna */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Secciones del Catálogo Web"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0B0B11] border border-white/[0.07]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeSection === "conexion"}
              onClick={() => setActiveSection("conexion")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeSection === "conexion"
                  ? "bg-violet-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]"
              }`}
            >
              <Globe size={14} />
              <span>Conexión</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeSection === "publicacion"}
              onClick={() => setActiveSection("publicacion")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeSection === "publicacion"
                  ? "bg-violet-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]"
              }`}
            >
              <CloudUpload size={14} />
              <span>Publicación</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeSection === "vendedores"}
              onClick={() => setActiveSection("vendedores")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeSection === "vendedores"
                  ? "bg-violet-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]"
              }`}
            >
              <UserCog size={14} />
              <span>Vendedores y PINs</span>
            </button>
          </div>

          <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
            <Clock size={13} className="text-slate-500" />
            <span>Último sync:</span>
            <span className="font-mono text-slate-200">
              {lastSync ? new Date(lastSync).toLocaleString() : "Sin publicaciones"}
            </span>
          </div>
        </div>
      </div>

      {/* Cuerpo de la pestaña activa */}
      <div className="p-4 sm:p-5">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-400">
            <RefreshCw size={15} className="animate-spin text-violet-400" />
            <span>Cargando configuración del portal web...</span>
          </div>
        ) : (
          <>
            {/* TAB 1: CONEXIÓN Y AUTOMATIZACIÓN */}
            {activeSection === "conexion" && (
              <div className="flex flex-col gap-5">
                {/* Switch maestro de publicación automática */}
                <div className="flex flex-wrap items-center justify-between gap-4 p-3.5 rounded-xl bg-[#0E0E15] border border-white/[0.07]">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                        enabled
                          ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
                          : "bg-white/[0.04] border-white/10 text-slate-500"
                      }`}
                    >
                      <Zap size={16} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-slate-200">
                        Publicación automática tras ventas y cambios
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                        Envía solo los productos modificados en segundo plano sin interrumpir el cobro en caja.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => setEnabled((v) => !v)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full shrink-0 border transition-colors ${
                      enabled
                        ? "bg-emerald-500 border-emerald-400/50"
                        : "bg-[#1B1B27] border-white/10"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        enabled ? "translate-x-5" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>

                {/* Campos de credenciales */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                      <Link2 size={13} className="text-violet-400" />
                      <span>URL del Cloudflare Worker</span>
                    </label>
                    <input
                      type="url"
                      value={endpoint}
                      onChange={(e) => setEndpoint(e.target.value)}
                      placeholder="https://torrefuerte-catalogo-api.tu-cuenta.workers.dev"
                      className={`w-full px-3.5 py-2.5 rounded-xl bg-[#0B0B11] border text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 transition-colors ${
                        endpointValid
                          ? "border-white/10 focus:border-violet-500 focus:ring-violet-500/20"
                          : "border-rose-500/60 focus:border-rose-500 focus:ring-rose-500/20"
                      }`}
                    />
                    {!endpointValid ? (
                      <span className="text-[11px] text-rose-400">
                        Debe iniciar con https://
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-500">
                        Dirección pública del Worker que conecta con tu base D1.
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                        <KeyRound size={13} className="text-violet-400" />
                        <span>Clave de sincronización (SYNC_API_KEY)</span>
                      </label>
                      {hasApiKey && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          <ShieldCheck size={11} />
                          Cifrada
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        type={showApiKey ? "text" : "password"}
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        placeholder={
                          hasApiKey
                            ? "•••••••••••••••• (dejar vacío para conservar)"
                            : "Pega tu SYNC_API_KEY secreta"
                        }
                        className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-[#0B0B11] border border-white/10 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 focus:outline-none text-xs font-mono text-slate-100 placeholder:text-slate-600 placeholder:font-sans transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowApiKey((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-200 rounded-md transition-colors"
                        aria-label={showApiKey ? "Ocultar clave" : "Mostrar clave"}
                      >
                        {showApiKey ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      Se almacena cifrada localmente y nunca se expone a los vendedores.
                    </span>
                  </div>
                </div>

                {/* Frecuencia de agrupación (Debounce) */}
                <div className="p-3.5 rounded-xl bg-[#0E0E15] border border-white/[0.07] flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-200">
                        Espera antes de sincronizar cambios (agrupación)
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Agrupa varias ventas o ediciones seguidas en un solo envío para ahorrar lecturas/escrituras en Cloudflare.
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-violet-500/15 border border-violet-500/30 text-xs font-mono font-bold text-violet-300 tabular-nums">
                      {debounceSecs} seg
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex flex-wrap gap-1.5">
                      {DEBOUNCE_PRESETS.map((preset) => {
                        const active = debounceSecs === preset.secs;
                        return (
                          <button
                            key={preset.secs}
                            type="button"
                            onClick={() => setDebounceSecs(preset.secs)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                              active
                                ? "bg-violet-600/25 border-violet-500/50 text-violet-200"
                                : "bg-[#14141E] border-white/[0.08] text-slate-400 hover:text-slate-200 hover:border-white/15"
                            }`}
                          >
                            {preset.label} · {preset.hint}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-2 flex-1 min-w-[160px]">
                      <input
                        type="range"
                        min={60}
                        max={180}
                        step={10}
                        value={debounceSecs}
                        onChange={(e) => setDebounceSecs(Number(e.target.value))}
                        className="w-full accent-violet-500 cursor-pointer"
                        aria-label="Segundos de espera para sincronización automática"
                      />
                    </div>
                  </div>
                </div>

                {/* Pie de acción de guardado */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <p className="text-[11px] text-slate-500">
                    Estos ajustes se guardan de forma independiente a las preferencias locales del POS.
                  </p>
                  <button
                    type="button"
                    onClick={handleGuardar}
                    disabled={saving || !endpointValid}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 border border-violet-400/30 text-white text-xs font-semibold transition-colors shadow-sm"
                  >
                    {saving ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
                    <span>{saving ? "Guardando..." : "Guardar conexión"}</span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 2: PUBLICACIÓN MANUAL */}
            {activeSection === "publicacion" && (
              <div className="flex flex-col gap-4">
                {!isConfigured && (
                  <div className="rounded-xl bg-amber-500/12 border border-amber-500/30 p-3.5 text-xs text-amber-300 flex items-start gap-2.5">
                    <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-400" />
                    <div>
                      <p className="font-semibold">Falta configurar la conexión</p>
                      <p className="text-amber-300/80 mt-0.5">
                        Ve a la pestaña <span className="font-semibold">Conexión</span>, ingresa la URL del Worker y tu SYNC_API_KEY antes de publicar el catálogo.
                      </p>
                    </div>
                  </div>
                )}

                {lastStats && (
                  <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-emerald-300 font-semibold">
                      <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
                      <span>
                        Última publicación ({lastStats.completo ? "Completa" : "Incremental"}) completada
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-slate-300 font-mono">
                      <span>{lastStats.productos} productos</span>
                      {lastStats.eliminados > 0 && <span>{lastStats.eliminados} eliminados</span>}
                      <span>{lastStats.lotes} lotes</span>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Card 1: Publicación incremental */}
                  <div className="p-4 rounded-xl bg-[#0E0E15] border border-emerald-500/20 flex flex-col justify-between gap-4">
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-2 text-sm font-bold text-slate-100">
                          <CloudUpload size={16} className="text-emerald-400" />
                          <span>Publicar Cambios</span>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          Recomendado
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        Envía únicamente los productos que cambiaron de precio, nombre o stock desde la última sincronización. Rápido y ligero.
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={publishingMode !== null || !isConfigured}
                      onClick={() => handlePublicar(false)}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/35 text-emerald-300 text-xs font-semibold disabled:opacity-45 transition-colors"
                    >
                      {publishingMode === "incremental" ? (
                        <>
                          <RefreshCw size={14} className="animate-spin" />
                          <span>Publicando cambios...</span>
                        </>
                      ) : (
                        <>
                          <CloudUpload size={14} />
                          <span>Sincronizar cambios ahora</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Card 2: Subida completa */}
                  <div className="p-4 rounded-xl bg-[#0E0E15] border border-amber-500/20 flex flex-col justify-between gap-4">
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-2 text-sm font-bold text-slate-100">
                          <DatabaseBackup size={16} className="text-amber-400" />
                          <span>Subida Completa</span>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          Inicial / Respaldo
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        Reenvía todo el catálogo activo en lotes a Cloudflare D1. Úsalo la primera vez que activas el portal o tras una importación masiva.
                      </p>
                    </div>

                    {confirmFullSync ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={publishingMode !== null}
                          onClick={() => handlePublicar(true)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-amber-500/25 hover:bg-amber-500/35 border border-amber-400/40 text-amber-200 text-xs font-semibold transition-colors"
                        >
                          <Check size={14} />
                          <span>Confirmar subida</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmFullSync(false)}
                          className="px-3 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/10 text-slate-300 text-xs font-semibold transition-colors"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={publishingMode !== null || !isConfigured}
                        onClick={() => setConfirmFullSync(true)}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-semibold disabled:opacity-45 transition-colors"
                      >
                        {publishingMode === "full" ? (
                          <>
                            <RefreshCw size={14} className="animate-spin" />
                            <span>Subiendo catálogo completo...</span>
                          </>
                        ) : (
                          <>
                            <DatabaseBackup size={14} />
                            <span>Ejecutar subida completa</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: GESTIÓN DE VENDEDORES Y PINS */}
            {activeSection === "vendedores" && (
              <div className="flex flex-col gap-4">
                <div className="p-4 rounded-xl bg-[#0E0E15] border border-white/[0.07] flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-slate-200 flex items-center gap-1.5">
                        <UserCheck size={15} className="text-violet-400" />
                        <span>Crear o actualizar acceso de vendedor</span>
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Si el usuario ya existe en D1, se actualizará su nombre y/o PIN. El PIN siempre debe tener 6 dígitos.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-slate-300">
                        Usuario <span className="text-rose-400">*</span>
                      </label>
                      <div className="relative">
                        <User
                          size={14}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
                        />
                        <input
                          type="text"
                          value={vendedorUsuario}
                          onChange={(e) => {
                            setVendedorUsuario(e.target.value);
                            setConfirmRevoke(false);
                          }}
                          placeholder="ej. mostrador1"
                          autoCapitalize="none"
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#14141E] border border-white/10 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 focus:outline-none text-xs text-slate-100 placeholder:text-slate-600 transition-colors"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-slate-300">
                        Nombre visible <span className="text-slate-500 font-normal">(opcional)</span>
                      </label>
                      <input
                        type="text"
                        value={vendedorNombre}
                        onChange={(e) => setVendedorNombre(e.target.value)}
                        placeholder="ej. Carlos López"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#14141E] border border-white/10 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 focus:outline-none text-xs text-slate-100 placeholder:text-slate-600 transition-colors"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-slate-300">
                          PIN de 6 dígitos
                        </label>
                        <button
                          type="button"
                          onClick={generarPinAleatorio}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-400 hover:text-violet-300 transition-colors"
                        >
                          <Shuffle size={11} />
                          <span>Generar</span>
                        </button>
                      </div>
                      <div className="relative flex items-center gap-1.5">
                        <div className="relative flex-1">
                          <KeyRound
                            size={14}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
                          />
                          <input
                            type={showPin ? "text" : "password"}
                            inputMode="numeric"
                            maxLength={6}
                            value={vendedorPin}
                            onChange={(e) => {
                              setVendedorPin(e.target.value.replace(/\D/g, "").slice(0, 6));
                              setPinCopied(false);
                            }}
                            placeholder="••••••"
                            className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-[#14141E] border border-white/10 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 focus:outline-none text-xs font-mono tracking-[0.22em] text-slate-100 placeholder:text-slate-600 transition-colors"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPin((v) => !v)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-200 transition-colors"
                            aria-label={showPin ? "Ocultar PIN" : "Mostrar PIN"}
                          >
                            {showPin ? <EyeOff size={14} /> : <Eye size={14} />}
                          </button>
                        </div>

                        {vendedorPin.length === 6 && (
                          <button
                            type="button"
                            onClick={copiarPin}
                            title="Copiar PIN"
                            className="p-2.5 rounded-xl bg-[#14141E] border border-white/10 hover:border-violet-500/40 text-slate-300 hover:text-white transition-colors shrink-0"
                          >
                            {pinCopied ? (
                              <Check size={14} className="text-emerald-400" />
                            ) : (
                              <Copy size={14} />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Acciones de vendedor: Guardar vs Revocar (con confirmación segura) */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.06]">
                    <div className="flex items-center gap-2">
                      {confirmRevoke ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] text-rose-300 font-medium">
                            <ShieldAlert size={14} className="text-rose-400 shrink-0" />
                            ¿Revocar a &ldquo;{vendedorUsuario.trim()}&rdquo;?
                          </span>
                          <button
                            type="button"
                            disabled={vendedorLoading}
                            onClick={() => handleAdminVendedor("revocar")}
                            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                          >
                            Sí, revocar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRevoke(false)}
                            className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-slate-300 text-xs font-semibold transition-colors"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={vendedorLoading || !vendedorUsuario.trim() || !isConfigured}
                          onClick={() => setConfirmRevoke(true)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/12 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-xs font-semibold disabled:opacity-40 transition-colors"
                        >
                          <UserX size={14} />
                          <span>Revocar acceso y sesiones</span>
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={vendedorLoading || !vendedorUsuario.trim() || !isConfigured}
                      onClick={() => handleAdminVendedor("guardar")}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-45 border border-violet-400/30 text-white text-xs font-semibold transition-colors"
                    >
                      {vendedorLoading ? (
                        <RefreshCw size={14} className="animate-spin" />
                      ) : (
                        <Save size={14} />
                      )}
                      <span>Guardar vendedor</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
