import { Categoria } from "../../../../api/tauri";
import { ProductoInput } from "../types";
import { UNIDADES_MEDIDA } from "../types";
import { Receipt } from "lucide-react";
import { Select } from "../../../../components/ui/Select";

interface ProductoFormProps {
    formData: ProductoInput;
    onChange: (updated: ProductoInput) => void;
    categorias: Categoria[];
    marcas: string[];
    proveedores: string[];
    customMarca: boolean;
    customProveedor: boolean;
    nuevaMarca: string;
    nuevoProveedor: string;
    onToggleCustomMarca: () => void;
    onToggleCustomProveedor: () => void;
    onNuevaMarcaChange: (v: string) => void;
    onNuevoProveedorChange: (v: string) => void;
    // IVA checkbox — manejado desde el padre (ProductoModal)
    calcularIva: boolean;
    onToggleIva: () => void;
    precioCompraBase: number;
    onPrecioCompraBaseChange: (v: number) => void;
    globalIva: number;
}

const inputCls =
    "glass-input w-full bg-[#0A0A10] border border-white/10 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-violet-500 outline-none transition-colors";

const PriceInput = ({
    label,
    value,
    onChange,
    required = false,
    highlight = false,
    readOnly = false,
}: {
    label: string;
    value: number | undefined;
    onChange: (v: number) => void;
    required?: boolean;
    highlight?: boolean;
    readOnly?: boolean;
}) => (
    <div className="space-y-1.5">
        <label
            className={`text-xs font-bold uppercase tracking-wide ${
                highlight ? "text-emerald-400" : "text-slate-400"
            }`}
        >
            {label}
            {required && <span className="text-rose-400 ml-1">*</span>}
        </label>
        <div className="relative">
            <span
                className={`absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold ${
                    highlight ? "text-emerald-400" : "text-slate-500"
                }`}
            >
                $
            </span>
            <input
                type="number"
                step="0.01"
                required={required}
                readOnly={readOnly}
                placeholder="0.00"
                value={!value || value === 0 ? "" : value}
                onChange={(e) => onChange(e.target.value === "" ? 0 : Number(e.target.value))}
                className={`w-full rounded-xl pl-7 pr-3 py-2 text-sm outline-none transition-colors ${
                    readOnly
                        ? "bg-[#14141E] border border-white/[0.06] text-slate-500 cursor-not-allowed"
                        : highlight
                            ? "bg-emerald-500/12 border border-emerald-500/30 text-emerald-300 font-bold placeholder-emerald-500/40 focus:border-emerald-400"
                            : "glass-input bg-[#0A0A10] border border-white/10 text-white placeholder-slate-500 focus:border-violet-500"
                }`}
            />
        </div>
    </div>
);

export function ProductoForm({
    formData,
    onChange,
    categorias,
    marcas,
    proveedores,
    customMarca,
    customProveedor,
    nuevaMarca,
    nuevoProveedor,
    onToggleCustomMarca,
    onToggleCustomProveedor,
    onNuevaMarcaChange,
    onNuevoProveedorChange,
    calcularIva,
    onToggleIva,
    precioCompraBase,
    onPrecioCompraBaseChange,
    globalIva,
}: ProductoFormProps) {
    const set = (partial: Partial<ProductoInput>) =>
        onChange({ ...formData, ...partial });

    // Preview del precio con IVA — solo visual, el cálculo real lo hace ProductoModal
    const precioCompraEfectivo = calcularIva
        ? parseFloat((precioCompraBase * (1 + globalIva)).toFixed(2))
        : precioCompraBase;

    return (
        <div className="space-y-6">
            {/* Section 1: Información Principal */}
            <div>
                <h3 className="text-xs font-bold text-violet-300 uppercase tracking-wider mb-4 border-b border-white/[0.08] pb-2">
                    Información Principal
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                    {/* Nombre */}
                    <div className="space-y-1.5 md:col-span-2">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">
                            Nombre del Producto <span className="text-rose-400">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            placeholder="Ej. Llave ajustable 10 pulgadas"
                            value={formData.nombre}
                            onChange={(e) => set({ nombre: e.target.value })}
                            className={inputCls + " font-semibold"}
                        />
                    </div>

                    {/* Código Barras */}
                    <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">
                            Código Barras
                        </label>
                        <input
                            type="text"
                            placeholder="EAN-13 / Code128"
                            value={formData.codigo_barras || ""}
                            onChange={(e) => set({ codigo_barras: e.target.value })}
                            className={inputCls + " font-mono"}
                        />
                    </div>

                    {/* Código Interno */}
                    <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">
                            Código Interno / Clave
                        </label>
                        <input
                            type="text"
                            placeholder="Clave interna"
                            value={formData.codigo_interno || ""}
                            onChange={(e) => set({ codigo_interno: e.target.value })}
                            className={inputCls + " font-mono"}
                        />
                    </div>
                </div>
            </div>

            {/* Section 2: Clasificación */}
            <div>
                <h3 className="text-xs font-bold text-violet-300 uppercase tracking-wider mb-4 border-b border-white/[0.08] pb-2">
                    Clasificación
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 items-start">
                    {/* Categoría */}
                    <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-wide h-5 flex items-center">
                            Categoría
                        </label>
                        <Select
                            accent="violet"
                            searchable
                            value={String(formData.categoria_id)}
                            onChange={(val) => set({ categoria_id: Number(val) })}
                            options={categorias.map((c) => ({ value: String(c.id), label: c.nombre }))}
                            className="w-full"
                        />
                    </div>

                    {/* Marca */}
                    <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-wide h-5 flex items-center justify-between">
                            Marca
                            <button
                                type="button"
                                onClick={onToggleCustomMarca}
                                className="text-violet-400 hover:text-violet-300 text-xs font-bold transition-colors normal-case"
                            >
                                {customMarca ? "Seleccionar existente" : "+ Nueva"}
                            </button>
                        </label>
                        {customMarca ? (
                            <input
                                type="text"
                                placeholder="NUEVA MARCA"
                                value={nuevaMarca}
                                onChange={(e) => onNuevaMarcaChange(e.target.value.toUpperCase())}
                                className={inputCls}
                            />
                        ) : (
                            <Select
                                accent="violet"
                                searchable
                                value={formData.marca || ""}
                                onChange={(val) => set({ marca: val })}
                                options={[
                                    { value: "", label: "-- Seleccionar --" },
                                    ...marcas.map((m) => ({ value: m, label: m })),
                                ]}
                                className="w-full"
                            />
                        )}
                    </div>

                    {/* Proveedor */}
                    <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-wide h-5 flex items-center justify-between">
                            Proveedor
                            <button
                                type="button"
                                onClick={onToggleCustomProveedor}
                                className="text-sky-400 hover:text-sky-300 text-xs font-bold transition-colors normal-case"
                            >
                                {customProveedor ? "Seleccionar existente" : "+ Nuevo"}
                            </button>
                        </label>
                        {customProveedor ? (
                            <input
                                type="text"
                                placeholder="NUEVO PROVEEDOR"
                                value={nuevoProveedor}
                                onChange={(e) =>
                                    onNuevoProveedorChange(e.target.value.toUpperCase())
                                }
                                className={inputCls}
                            />
                        ) : (
                            <Select
                                accent="violet"
                                searchable
                                value={formData.proveedor || ""}
                                onChange={(val) => set({ proveedor: val })}
                                options={[
                                    { value: "", label: "-- Seleccionar --" },
                                    ...proveedores.map((p) => ({ value: p, label: p })),
                                ]}
                                className="w-full"
                            />
                        )}
                    </div>

                    {/* Unidad Medida */}
                    <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-wide h-5 flex items-center">
                            Unidad Medida
                        </label>
                        <Select
                            accent="violet"
                            value={formData.tipo_medida}
                            onChange={(val) => set({ tipo_medida: val })}
                            options={UNIDADES_MEDIDA.map((u) => ({ value: u, label: u }))}
                            className="w-full"
                        />
                    </div>

                    {/* Descripción */}
                    <div className="col-span-1 md:col-span-2 space-y-1.5">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">
                            Descripción Detallada
                        </label>
                        <textarea
                            value={formData.descripcion || ""}
                            onChange={(e) => set({ descripcion: e.target.value })}
                            rows={2}
                            placeholder="Detalles opcionales del producto..."
                            className="glass-input w-full bg-[#0A0A10] border border-white/10 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-violet-500 outline-none resize-none transition-colors"
                        />
                    </div>
                </div>
            </div>

            {/* Section 3: Precios e Inventario */}
            <div>
                <h3 className="text-xs font-bold text-violet-300 uppercase tracking-wider mb-4 border-b border-white/[0.08] pb-2">
                    Precios e Inventario
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-4">

                    {/* Precio Compra con checkbox IVA */}
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between h-5">
                            <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">
                                Precio Compra
                            </label>
                            {/* Checkbox IVA */}
                            <button
                                type="button"
                                onClick={onToggleIva}
                                className={`flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase transition-all ${
                                    calcularIva
                                        ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                                        : "bg-[#0A0A10] border-white/10 text-slate-400 hover:border-white/20 hover:text-slate-200"
                                }`}
                            >
                                <Receipt className="w-3 h-3" />
                                IVA {Math.round(globalIva * 100)}%
                                <span className={`w-3 h-3 rounded-sm border flex items-center justify-center ${
                                    calcularIva ? "bg-amber-400 border-amber-300" : "border-white/20"
                                }`}>
                                    {calcularIva && <span className="w-1.5 h-1.5 rounded-full bg-[#08080C]" />}
                                </span>
                            </button>
                        </div>

                        {/* Input precio base */}
                        <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500">$</span>
                            <input
                                type="number"
                                step="0.01"
                                placeholder="0.00"
                                value={precioCompraBase === 0 ? "" : precioCompraBase}
                                onChange={(e) => onPrecioCompraBaseChange(e.target.value === "" ? 0 : Number(e.target.value))}
                                className="glass-input w-full rounded-xl pl-7 pr-3 py-2 text-sm outline-none transition-colors bg-[#0A0A10] border border-white/10 text-white placeholder-slate-500 focus:border-violet-500"
                            />
                        </div>

                        {/* Preview precio con IVA */}
                        {calcularIva && (
                            <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-amber-500/12 border border-amber-500/30">
                                <span className="text-[10px] text-amber-300 font-bold uppercase">Con IVA →</span>
                                <span className="text-sm font-black text-amber-300 tabular-nums">
                                    ${precioCompraEfectivo.toFixed(2)}
                                </span>
                            </div>
                        )}
                    </div>

                    <PriceInput
                        label="Precio Venta"
                        value={formData.precio_venta}
                        onChange={(v) => set({ precio_venta: v })}
                        required
                        highlight
                    />
                    <PriceInput
                        label="Precio Mayoreo"
                        value={formData.precio_mayoreo}
                        onChange={(v) => set({ precio_mayoreo: v })}
                    />

                    {/* Precio Distribuidor */}
                    <PriceInput
                        label="Precio Distribuidor"
                        value={formData.precio_distribuidor}
                        onChange={(v) => set({ precio_distribuidor: v })}
                    />

                    {/* Stock */}
                    <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">
                            Stock Actual
                        </label>
                        <input
                            type="number"
                            placeholder="0"
                            value={formData.stock === 0 ? "" : formData.stock}
                            onChange={(e) =>
                                set({ stock: e.target.value === "" ? 0 : Number(e.target.value) })
                            }
                            className={inputCls + " font-bold tabular-nums"}
                        />
                    </div>

                    {/* Facturable */}
                    <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">
                            Facturable
                        </label>
                        <Select
                            accent={formData.facturable ? "emerald" : "rose"}
                            value={formData.facturable ? "true" : "false"}
                            onChange={(val) => set({ facturable: val === "true" })}
                            options={[
                                { value: "true", label: "Sí" },
                                { value: "false", label: "No" },
                            ]}
                            className="w-full"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}
