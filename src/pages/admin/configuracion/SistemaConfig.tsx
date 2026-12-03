import { useState, useEffect } from "react";
import {
  Cloud,
  Coins,
  Image as ImageIcon,
  Moon,
  Palette,
  RefreshCw,
  Save,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import { api } from "../../../api/tauri";
import { notify } from "../../../utils/sileo";
import { Select } from "../../../components/ui/Select";
import { CatalogoWebConfigCard } from "./CatalogoWebConfigCard";

export function SistemaConfig() {
  const [tema, setTema] = useState<string>("dark");
  const [logoBase64, setLogoBase64] = useState<string>("");
  const [moneda, setMoneda] = useState<string>("MXN");
  const [iva, setIva] = useState<string>("16");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    cargarConfig();
  }, []);

  async function cargarConfig() {
    try {
      const res = await api.obtenerConfiguracion();
      if (res.success && res.data) {
        if (res.data.sistema_tema) setTema(res.data.sistema_tema);
        if (res.data.sistema_logo) setLogoBase64(res.data.sistema_logo);
        if (res.data.sistema_moneda) setMoneda(res.data.sistema_moneda);
        if (res.data.sistema_iva) setIva(res.data.sistema_iva);
      }
    } catch (error) {
      console.error("Error al cargar configuración del sistema", error);
    } finally {
      setLoading(false);
    }
  }

  async function handleGuardar() {
    setSaving(true);
    try {
      const configToSave = {
        sistema_tema: tema,
        sistema_logo: logoBase64,
        sistema_moneda: moneda,
        sistema_iva: iva,
        // Sincronización en la nube deshabilitada en Beta (ver CLOUD_SYNC_BETA.md)
        CLOUD_SYNC_ENABLED: "0",
      };
      const res = await api.guardarConfiguracion(configToSave);
      if (res.success) {
        notify.success({ title: "Guardado", description: "Preferencias del sistema actualizadas." });
      } else {
        notify.error({ title: "Error", description: res.message });
      }
    } catch (error) {
      notify.error({ title: "Error", description: "No se pudieron guardar las preferencias." });
    } finally {
      setSaving(false);
    }
  }

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      notify.error({ title: "Error", description: "La imagen no debe superar los 2MB." });
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      setLogoBase64(event.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="bg-[#0E0E15] rounded-xl border border-white/[0.08] p-5 sm:p-6 flex flex-col gap-5 h-full min-h-0">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.07] shrink-0">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
            Preferencias del Sistema
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Ajustes visuales, fiscales y módulos conectados del punto de venta
          </p>
        </div>
        <button
          onClick={handleGuardar}
          disabled={loading || saving}
          className="inline-flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-500 border border-violet-400/30 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors"
        >
          {saving ? <RefreshCw size={15} className="animate-spin" /> : <Save size={15} />}
          <span>Guardar Preferencias POS</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar min-h-0 pr-1">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Apariencia */}
        <div className="bg-[#14141E] p-4 sm:p-5 rounded-xl border border-white/[0.08]">
          <h3 className="text-sm font-bold text-slate-200 mb-4 flex items-center gap-2">
            <Palette size={16} className="text-violet-400" />
            <span>Apariencia</span>
          </h3>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setTema("dark")}
              className={`flex-1 flex flex-col items-center gap-2 p-3.5 rounded-xl border-2 transition-colors ${
                tema === "dark"
                  ? "border-violet-500 bg-violet-500/15 text-violet-300"
                  : "border-white/[0.06] bg-[#0E0E15] hover:bg-white/[0.06] text-slate-400"
              }`}
            >
              <Moon size={22} />
              <span className="text-xs font-semibold">Modo Oscuro</span>
            </button>
            <button
              type="button"
              disabled
              className="relative flex-1 flex flex-col items-center gap-2 p-3.5 rounded-xl border-2 border-white/[0.05] bg-[#0E0E15]/60 text-slate-500 opacity-60 cursor-not-allowed"
            >
              <div className="absolute top-2 right-2 px-1.5 py-0.5 rounded text-[9px] font-bold bg-violet-500/15 text-violet-300 border border-violet-500/30 uppercase">
                Próximamente
              </div>
              <Sun size={22} />
              <span className="text-xs font-semibold">Modo Claro</span>
            </button>
          </div>
        </div>

        {/* Logo Global */}
        <div className="bg-[#14141E] p-4 sm:p-5 rounded-xl border border-white/[0.08]">
          <h3 className="text-sm font-bold text-slate-200 mb-4 flex items-center gap-2">
            <ImageIcon size={16} className="text-violet-400" />
            <span>Logotipo Principal</span>
          </h3>
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-xl bg-[#0E0E15] border border-white/[0.08] flex items-center justify-center overflow-hidden shrink-0">
              {logoBase64 ? (
                <img src={logoBase64} alt="Logo" className="w-full h-full object-contain" />
              ) : (
                <ImageIcon size={22} className="text-slate-600" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs text-slate-400 mb-2.5 leading-relaxed">
                Usado en el sistema, PDFs (pedidos y cotizaciones) y reportes. Recomendado 200x200px (máx. 2MB).
              </p>
              <div className="flex flex-wrap gap-2">
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1B1B27] hover:bg-white/10 border border-white/10 rounded-lg text-slate-200 text-xs font-medium transition-colors">
                  <Upload size={13} />
                  <span>Cargar Imagen</span>
                  <input
                    type="file"
                    accept="image/png, image/jpeg, image/webp"
                    className="hidden"
                    onChange={handleLogoUpload}
                  />
                </label>
                {logoBase64 && (
                  <button
                    type="button"
                    onClick={() => setLogoBase64("")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/25 rounded-lg text-rose-300 text-xs font-medium transition-colors"
                  >
                    <Trash2 size={13} />
                    <span>Quitar</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Localización y Finanzas */}
        <div className="bg-[#14141E] p-4 sm:p-5 rounded-xl border border-white/[0.08]">
          <h3 className="text-sm font-bold text-slate-200 mb-4 flex items-center gap-2">
            <Coins size={16} className="text-violet-400" />
            <span>Localización y Finanzas</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1.5">
                Moneda Principal
              </label>
              <Select
                value={moneda}
                onChange={(val) => setMoneda(val)}
                options={[
                  { value: "MXN", label: "Pesos Mexicanos (MXN)" },
                  { value: "USD", label: "Dólares (USD)" },
                  { value: "EUR", label: "Euros (EUR)" },
                ]}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1.5">
                Tasa de IVA (%)
              </label>
              <div className="flex flex-col">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    disabled
                    className="w-8 h-8 flex items-center justify-center shrink-0 bg-[#1B1B27] rounded-lg border border-white/10 text-slate-400 font-bold opacity-50 cursor-not-allowed"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    value={iva}
                    disabled
                    className="w-full text-center px-3 py-1.5 rounded-lg text-sm text-slate-400 font-bold border border-white/[0.08] bg-[#0E0E15] cursor-not-allowed [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <button
                    type="button"
                    disabled
                    className="w-8 h-8 flex items-center justify-center shrink-0 bg-[#1B1B27] rounded-lg border border-white/10 text-slate-400 font-bold opacity-50 cursor-not-allowed"
                  >
                    +
                  </button>
                </div>
                <p className="text-[10px] text-violet-300/90 mt-1.5">
                  Fijo al estándar nacional (16%) temporalmente
                </p>
              </div>
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-3">
            Estos datos se utilizarán por defecto al calcular impuestos y mostrar precios en todo el sistema.
          </p>
        </div>

        {/* Módulo Beta: Nube (AWS Serverless - Deshabilitado temporalmente) */}
        <div className="bg-[#14141E] p-4 sm:p-5 rounded-xl border border-white/[0.08] flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
              <Cloud size={16} className="text-violet-400" />
              <span>Nube Multi-Sucursal</span>
            </h3>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-500/15 text-violet-300 border border-violet-500/30 uppercase">
              Beta · Próximamente
            </span>
          </div>
          <div className="flex flex-col p-3.5 bg-[#0E0E15]/80 rounded-xl border border-white/[0.07] flex-1 opacity-75">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs sm:text-sm font-semibold text-slate-300">
                Sincronización Multi-Sucursal
              </p>
              <button
                type="button"
                disabled
                title="Función en Beta: actualmente deshabilitada para priorizar la operación local"
                className="relative inline-flex h-6 w-11 items-center rounded-full shrink-0 border border-white/10 bg-[#1B1B27] cursor-not-allowed opacity-60"
              >
                <span className="inline-block h-4 w-4 transform rounded-full bg-slate-400 translate-x-1" />
              </button>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Esta función está en fase <span className="text-violet-300 font-semibold">Beta</span> y se encuentra desactivada mientras migramos la arquitectura a{" "}
              <span className="text-slate-300 font-medium">AWS Serverless (Lambda)</span>. Tu aplicación opera 100% local y tus respaldos en Cloudflare R2 siguen funcionando con normalidad.
            </p>
          </div>
        </div>

        {/* Catálogo Web Móvil (Cloudflare Worker + D1) */}
        <CatalogoWebConfigCard />
        </div>
      </div>
    </div>
  );
}
