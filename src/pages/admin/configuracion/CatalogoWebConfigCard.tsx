import { useEffect, useState } from "react";
import { CloudUpload, KeyRound, RefreshCw, Save, Smartphone, UserCog } from "lucide-react";
import { api } from "../../../api/tauri";
import { notify } from "../../../utils/sileo";

export function CatalogoWebConfigCard() {
  const [enabled, setEnabled] = useState(false);
  const [endpoint, setEndpoint] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [hasApiKey, setHasApiKey] = useState(false);
  const [debounceSecs, setDebounceSecs] = useState(90);
  const [lastSync, setLastSync] = useState("");

  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);

  // Control rápido de vendedores
  const [vendedorUsuario, setVendedorUsuario] = useState("");
  const [vendedorNombre, setVendedorNombre] = useState("");
  const [vendedorPin, setVendedorPin] = useState("");
  const [vendedorLoading, setVendedorLoading] = useState(false);

  useEffect(() => {
    cargar();
  }, []);

  async function cargar() {
    try {
      const res = await api.obtenerConfigCatalogoWeb();
      if (res.success && res.data) {
        setEnabled(res.data.enabled);
        setEndpoint(res.data.endpoint);
        setHasApiKey(res.data.has_api_key);
        setDebounceSecs(res.data.debounce_secs);
        setLastSync(res.data.last_sync);
      }
    } catch (err) {
      console.error("Error al cargar config de catálogo web", err);
    }
  }

  async function handleGuardar() {
    setSaving(true);
    try {
      const res = await api.guardarConfigCatalogoWeb({
        enabled,
        endpoint,
        apiKey: apiKey.trim() || null,
        debounceSecs,
      });
      if (res.success && res.data) {
        setHasApiKey(res.data.has_api_key);
        setEndpoint(res.data.endpoint);
        setDebounceSecs(res.data.debounce_secs);
        setApiKey("");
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
    setPublishing(true);
    try {
      const res = await api.publicarCatalogo(completo);
      if (res.success && res.data) {
        setLastSync(res.data.ultimo_sync);
        notify.success({ title: "Publicación exitosa", description: res.message });
      } else {
        notify.error({ title: "Error al publicar", description: res.message });
      }
    } catch {
      notify.error({ title: "Error", description: "Fallo inesperado al publicar catálogo." });
    } finally {
      setPublishing(false);
    }
  }

  async function handleAdminVendedor(accion: "guardar" | "revocar") {
    if (!vendedorUsuario.trim()) {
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

    setVendedorLoading(true);
    try {
      const res = await api.administrarVendedorWeb(
        accion === "revocar"
          ? { usuario: vendedorUsuario.trim(), activo: false, revocar_sesiones: true }
          : {
              usuario: vendedorUsuario.trim(),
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
              ? `Se desactivó '${vendedorUsuario.trim()}' y se cerraron sus sesiones.`
              : `Vendedor '${vendedorUsuario.trim()}' guardado en Cloudflare D1.`,
        });
        setVendedorPin("");
      } else {
        notify.error({ title: "Error", description: res.message });
      }
    } catch {
      notify.error({ title: "Error", description: "No se pudo contactar al Worker." });
    } finally {
      setVendedorLoading(false);
    }
  }

  return (
    <div className="bg-[#14141E] p-4 rounded-xl border border-white/[0.08] lg:col-span-2 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Smartphone size={18} className="text-emerald-400" />
          <h3 className="text-sm font-bold text-slate-200">
            Catálogo Web Móvil (Cloudflare D1 · Solo Lectura)
          </h3>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="rounded border-white/20 bg-[#0E0E15] text-violet-600 focus:ring-violet-500"
            />
            Publicación automática tras ventas/cambios
          </label>
          <button
            type="button"
            onClick={handleGuardar}
            disabled={saving}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors"
          >
            {saving ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
            Guardar
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1">
            URL del Cloudflare Worker
          </label>
          <input
            type="url"
            value={endpoint}
            onChange={(e) => setEndpoint(e.target.value)}
            placeholder="https://torrefuerte-catalogo-api.xxx.workers.dev"
            className="w-full px-3 py-2 rounded-lg bg-[#0E0E15] border border-white/10 text-xs text-slate-200 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1">
            SYNC_API_KEY {hasApiKey && <span className="text-emerald-400">(guardada cifrada)</span>}
          </label>
          <div className="relative">
            <KeyRound size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={hasApiKey ? "Dejar vacío para conservar la actual" : "Pega tu SYNC_API_KEY"}
              className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#0E0E15] border border-white/10 text-xs text-slate-200 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1">
            Debounce automático (60–180 seg)
          </label>
          <input
            type="number"
            min={60}
            max={180}
            value={debounceSecs}
            onChange={(e) => setDebounceSecs(Number(e.target.value) || 90)}
            className="w-full px-3 py-2 rounded-lg bg-[#0E0E15] border border-white/10 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Acciones de publicación */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-[#0E0E15]/80 border border-white/[0.06]">
        <div className="text-xs text-slate-400">
          Última publicación:{" "}
          <span className="text-slate-200 font-mono">
            {lastSync ? new Date(lastSync).toLocaleString() : "Nunca (requiere subida inicial)"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={publishing}
            onClick={() => handlePublicar(false)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 text-xs font-semibold disabled:opacity-50"
          >
            {publishing ? <RefreshCw size={14} className="animate-spin" /> : <CloudUpload size={14} />}
            Publicar Cambios
          </button>
          <button
            type="button"
            disabled={publishing}
            onClick={() => handlePublicar(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-semibold disabled:opacity-50"
          >
            Subida Completa (Inicial)
          </button>
        </div>
      </div>

      {/* Gestión rápida de PINs de vendedores */}
      <div className="p-3 rounded-lg bg-[#0E0E15]/60 border border-white/[0.06] flex flex-col gap-2.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
          <UserCog size={14} className="text-violet-400" />
          Administrar Vendedores Web (Crear / Cambiar PIN / Revocar acceso)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            type="text"
            value={vendedorUsuario}
            onChange={(e) => setVendedorUsuario(e.target.value)}
            placeholder="Usuario (ej. mostrador1)"
            className="px-3 py-1.5 rounded-lg bg-[#14141E] border border-white/10 text-xs text-slate-200 placeholder:text-slate-600"
          />
          <input
            type="text"
            value={vendedorNombre}
            onChange={(e) => setVendedorNombre(e.target.value)}
            placeholder="Nombre (opcional)"
            className="px-3 py-1.5 rounded-lg bg-[#14141E] border border-white/10 text-xs text-slate-200 placeholder:text-slate-600"
          />
          <input
            type="password"
            maxLength={6}
            value={vendedorPin}
            onChange={(e) => setVendedorPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="PIN 6 dígitos"
            className="px-3 py-1.5 rounded-lg bg-[#14141E] border border-white/10 text-xs font-mono text-slate-200 placeholder:text-slate-600"
          />
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={vendedorLoading}
              onClick={() => handleAdminVendedor("guardar")}
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-violet-600/80 hover:bg-violet-500 text-white text-xs font-semibold disabled:opacity-50"
            >
              Guardar PIN
            </button>
            <button
              type="button"
              disabled={vendedorLoading}
              onClick={() => handleAdminVendedor("revocar")}
              className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 text-rose-300 text-xs font-semibold disabled:opacity-50"
            >
              Revocar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

