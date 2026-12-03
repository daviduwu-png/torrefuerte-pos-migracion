import { useState, useEffect } from "react";
import { Box, Check, Loader2 } from "lucide-react";
import { Categoria, api } from "../../../../api/tauri";
import { Modal } from "../../../../components/ui/Modal";
import { Producto, ProductoInput } from "../types";
import { ProductoForm } from "./ProductoForm";

interface ProductoModalProps {
  open: boolean;
  productoEditando: Producto | null;
  formData: ProductoInput;
  saving: boolean;
  categorias: Categoria[];
  marcas: string[];
  proveedores: string[];
  onClose: () => void;
  onFormChange: (updated: ProductoInput) => void;
  onSave: (
    e: React.FormEvent,
    formData: ProductoInput,
    productoEditando: Producto | null,
    customMarca: boolean,
    nuevaMarca: string,
    customProveedor: boolean,
    nuevoProveedor: string,
    onSuccess: () => void,
  ) => Promise<void>;
}

export function ProductoModal({
  open,
  productoEditando,
  formData,
  saving,
  categorias,
  marcas,
  proveedores,
  onClose,
  onFormChange,
  onSave,
}: ProductoModalProps) {
  const [customMarca, setCustomMarca] = useState(false);
  const [customProveedor, setCustomProveedor] = useState(false);
  const [nuevaMarca, setNuevaMarca] = useState("");
  const [nuevoProveedor, setNuevoProveedor] = useState("");

  const [calcularIva, setCalcularIva] = useState(false);
  const [precioCompraBase, setPrecioCompraBase] = useState<number>(0);
  const [ivaGlobal, setIvaGlobal] = useState<number>(0.16);

  useEffect(() => {
    if (!open) return;
    let mounted = true;
    const yaIncluye = formData.precio_compra_incluye_iva ?? false;
    setCalcularIva(yaIncluye);

    api.obtenerConfiguracion().then((res) => {
      if (!mounted) return;
      let currentIva = 0.16;
      if (res.success && res.data && res.data.sistema_iva) {
        const parsed = parseFloat(res.data.sistema_iva);
        if (!isNaN(parsed)) currentIva = parsed / 100;
      }
      setIvaGlobal(currentIva);

      const base = yaIncluye
        ? parseFloat((formData.precio_compra / (1 + currentIva)).toFixed(2))
        : (formData.precio_compra ?? 0);
      setPrecioCompraBase(base);
    });

    return () => {
      mounted = false;
    };
  }, [open, productoEditando?.id]);

  if (!open) return null;

  const handleToggleIva = () => {
    const nuevoCalcula = !calcularIva;
    setCalcularIva(nuevoCalcula);
    const efectivo = nuevoCalcula
      ? parseFloat((precioCompraBase * (1 + ivaGlobal)).toFixed(2))
      : precioCompraBase;
    onFormChange({
      ...formData,
      precio_compra: efectivo,
      precio_compra_incluye_iva: nuevoCalcula,
    });
  };

  const handlePrecioBaseChange = (v: number) => {
    setPrecioCompraBase(v);
    const efectivo = calcularIva
      ? parseFloat((v * (1 + ivaGlobal)).toFixed(2))
      : v;
    onFormChange({
      ...formData,
      precio_compra: efectivo,
      precio_compra_incluye_iva: calcularIva,
    });
  };

  // ────────────────────────────────────────────────────────────────────────────

  const handleClose = () => {
    setCustomMarca(false);
    setCustomProveedor(false);
    setNuevaMarca("");
    setNuevoProveedor("");
    setCalcularIva(false);
    setPrecioCompraBase(0);
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) =>
    onSave(
      e,
      formData,
      productoEditando,
      customMarca,
      nuevaMarca,
      customProveedor,
      nuevoProveedor,
      handleClose,
    );

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="4xl"
      title={productoEditando ? "Editar Producto" : "Nuevo Producto"}
      subtitle="Información del inventario"
      icon={
        <div className="w-10 h-10 rounded-xl bg-violet-500/12 border border-violet-500/25 flex items-center justify-center">
          <Box className="w-5 h-5 text-violet-300" />
        </div>
      }
      bodyClassName="p-6 bg-[#0E0E15]"
      footer={
        <>
          <button
            type="button"
            onClick={handleClose}
            className="px-5 py-2 rounded-xl bg-[#14141E] hover:bg-white/[0.08] border border-white/12 text-slate-200 hover:text-white text-sm font-semibold transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="productForm"
            disabled={saving}
            className="px-6 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white border border-violet-400/30 text-sm font-bold flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Check className="w-4 h-4" />
            )}
            Guardar Cambios
          </button>
        </>
      }
    >
      <form id="productForm" onSubmit={handleSubmit}>
        <ProductoForm
          formData={formData}
          onChange={onFormChange}
          categorias={categorias}
          marcas={marcas}
          proveedores={proveedores}
          customMarca={customMarca}
          customProveedor={customProveedor}
          nuevaMarca={nuevaMarca}
          nuevoProveedor={nuevoProveedor}
          onToggleCustomMarca={() => setCustomMarca((v) => !v)}
          onToggleCustomProveedor={() => setCustomProveedor((v) => !v)}
          onNuevaMarcaChange={setNuevaMarca}
          onNuevoProveedorChange={setNuevoProveedor}
          calcularIva={calcularIva}
          onToggleIva={handleToggleIva}
          precioCompraBase={precioCompraBase}
          onPrecioCompraBaseChange={handlePrecioBaseChange}
          globalIva={ivaGlobal}
        />
      </form>
    </Modal>
  );
}
