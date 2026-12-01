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
    if (open) {
      const yaIncluye = formData.precio_compra_incluye_iva ?? false;
      setCalcularIva(yaIncluye);

      api.obtenerConfiguracion().then((res) => {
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
    }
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
        <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
          <Box className="w-6 h-6 text-blue-400" />
        </div>
      }
      bodyClassName="p-6 bg-slate-900/50"
      footer={
        <>
          <button
            type="button"
            onClick={handleClose}
            className="px-6 py-2.5 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white font-medium transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="productForm"
            disabled={saving}
            className="px-6 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-lg shadow-blue-900/20 flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Check className="w-5 h-5" />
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
