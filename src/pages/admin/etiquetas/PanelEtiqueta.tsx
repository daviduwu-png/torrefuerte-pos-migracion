import { useState } from "react";
import { api, ItemEtiqueta, Producto } from "../../../api/tauri";
import { generarEan13Interno, validarEan13 } from "./utils";
import { BarcodePreview } from "./BarcodePreview";
import {
  AlertTriangle,
  CheckCircle,
  Save,
  Printer,
  Minus,
  Plus,
} from "lucide-react";
import { notify } from "../../../utils/sileo";

export function PanelEtiqueta({
  producto,
  onAsignado,
}: {
  producto: Producto;
  onAsignado: (p: Producto) => void;
}) {
  const codigoGenerado = generarEan13Interno(producto.id);
  const [codigo, setCodigo] = useState(
    producto.codigo_barras ?? codigoGenerado,
  );
  const [copias, setCopias] = useState(1);
  const [guardando, setGuardando] = useState(false);
  const [imprimiendo, setImprimiendo] = useState(false);
  const tieneCodigo = !!producto.codigo_barras;
  const codigoValido = codigo.trim().length >= 4;
  const esEan13 = /^\d{13}$/.test(codigo.trim());
  const ean13Ok = !esEan13 || validarEan13(codigo.trim());

  async function handleAsignar() {
    if (!codigoValido || tieneCodigo) return;
    setGuardando(true);
    try {
      const res = await api.asignarCodigoBarras(producto.id, codigo.trim());
      if (res.success) {
        notify.success({
          title: "¡Código asignado!",
          description:
            "El código de barras se ha vinculado correctamente al producto.",
        });
        onAsignado({ ...producto, codigo_barras: codigo.trim() });
      } else {
        notify.error({
          title: "No se pudo asignar",
          description:
            res.message ||
            "Verifica que el código no esté en uso por otro producto.",
        });
      }
    } catch {
      notify.error({
        title: "Error de conexión",
        description:
          "No se pudo establecer comunicación con el servidor. Inténtalo de nuevo.",
      });
    } finally {
      setGuardando(false);
    }
  }

  async function handleImprimir() {
    if (!codigoValido) return;
    setImprimiendo(true);
    try {
      const items: ItemEtiqueta[] = [
        {
          codigo: codigo.trim(),
          codigo_interno: producto.codigo_interno || null,
          copias,
        },
      ];
      const target = localStorage.getItem("printer_etiquetas") || "auto";
      const res = await api.imprimirCodigosBarras(
        items,
        target === "auto" ? undefined : target,
      );
      if (res.success) {
        notify.success({
          title: "¡Enviado a imprimir!",
          description: `Se han enviado ${copias} copia(s) a la impresora de etiquetas.`,
        });
      } else {
        notify.error({
          title: "Error de impresión",
          description:
            res.message ||
            "Ocurrió un problema al intentar generar la etiqueta.",
        });
      }
    } catch {
      notify.error({
        title: "Error de impresora",
        description: "No se pudo comunicar con el servicio de impresión local.",
      });
    } finally {
      setImprimiendo(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Preview */}
      <div className="flex justify-center">
        <BarcodePreview
          codigo={codigo.trim()}
          codigoInterno={producto.codigo_interno || ""}
        />
      </div>

      {/* Nombre del producto */}
      <div className="bg-[#0A0A10] border border-white/[0.06] rounded-xl px-3.5 py-2.5 text-center">
        <p className="text-white font-semibold text-sm line-clamp-2 leading-snug">
          {producto.nombre}
        </p>
        <p className="text-slate-500 text-[11px] font-mono mt-0.5">
          ID #{producto.id}
        </p>
      </div>

      {/* Input código */}
      <div className="space-y-1.5">
        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Código de barras
        </label>
        <div className="flex gap-2">
          <input
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
            readOnly={tieneCodigo}
            placeholder="EAN-13 o código propio"
            className={`flex-1 min-w-0 glass-input bg-[#0A0A10] border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white placeholder-slate-500 focus:border-violet-500 outline-none transition-colors ${
              tieneCodigo ? "opacity-70 cursor-not-allowed bg-[#14141E]" : ""
            }`}
          />
          {!tieneCodigo && (
            <button
              type="button"
              onClick={() => setCodigo(codigoGenerado)}
              title="Generar EAN-13 interno"
              className="px-3 py-2 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 text-violet-300 border border-violet-500/30 text-xs font-bold transition-colors shrink-0"
            >
              Auto
            </button>
          )}
        </div>
        {tieneCodigo ? (
          <p className="text-emerald-400/90 text-xs flex items-center gap-1.5 pt-0.5">
            <CheckCircle size={13} className="shrink-0" /> Código de barras
            vinculado
          </p>
        ) : (
          <>
            {esEan13 && !ean13Ok && (
              <p className="text-amber-400 text-xs flex items-center gap-1.5 pt-0.5">
                <AlertTriangle size={13} className="shrink-0" /> Dígito
                verificador incorrecto
              </p>
            )}
            {esEan13 && ean13Ok && (
              <p className="text-emerald-400 text-xs flex items-center gap-1.5 pt-0.5">
                <CheckCircle size={13} className="shrink-0" /> EAN-13 válido
              </p>
            )}
            {!esEan13 && codigoValido && (
              <p className="text-sky-400 text-xs pt-0.5">
                Código personalizado (Code128)
              </p>
            )}
          </>
        )}
      </div>

      {/* Controles de Impresión */}
      <div className="space-y-2">
        <div className="bg-[#0A0A10] border border-white/[0.08] rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-slate-300">
            Copias a imprimir
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCopias((c) => Math.max(1, c - 1))}
              className="w-8 h-8 rounded-lg bg-[#14141E] hover:bg-white/[0.08] border border-white/10 text-slate-200 flex items-center justify-center transition-colors"
            >
              <Minus size={14} />
            </button>
            <span className="text-white font-bold text-base w-6 text-center tabular-nums">
              {copias}
            </span>
            <button
              type="button"
              onClick={() => setCopias((c) => Math.min(20, c + 1))}
              className="w-8 h-8 rounded-lg bg-[#14141E] hover:bg-white/[0.08] border border-white/10 text-slate-200 flex items-center justify-center transition-colors"
            >
              <Plus size={14} />
            </button>
          </div>
        </div>

        <p className="text-[11px] text-slate-500 px-1">
          La impresora de etiquetas se gestiona en Configuración.
        </p>
      </div>

      {/* Acciones */}
      <div className="flex gap-2 pt-1">
        {!tieneCodigo && (
          <button
            type="button"
            onClick={handleAsignar}
            disabled={guardando || !codigoValido}
            className="flex-1 py-2.5 px-3 rounded-xl bg-violet-600 hover:bg-violet-500 active:bg-violet-700 disabled:opacity-40 disabled:cursor-not-allowed text-white border border-violet-400/30 text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-sm"
          >
            <Save size={15} /> {guardando ? "Guardando…" : "Asignar"}
          </button>
        )}
        <button
          type="button"
          onClick={handleImprimir}
          disabled={imprimiendo || !codigoValido}
          className="flex-1 py-2.5 px-3 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed text-[#08080C] text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-sm"
        >
          <Printer size={15} /> {imprimiendo ? "Imprimiendo…" : "Imprimir"}
        </button>
      </div>
    </div>
  );
}
