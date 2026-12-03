import { useState, useEffect } from "react";
import {
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Save,
  Loader2,
} from "lucide-react";
import { notify } from "../../../../../utils/sileo";
import { getFechaHoy } from "../../../../../utils/dateFormat";
import DatePicker from "../../../../../components/ui/DatePicker";
import { Modal } from "../../../../../components/ui/Modal";
import { Producto, api } from "../../../../../api/tauri";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { getPdfLogoBase64 } from "../../../../../utils/pdfLogo";

interface ItemPedido {
  producto: Producto;
  cantidad: number;
}

interface NuevoPedidoModalProps {
  open: boolean;
  onClose: () => void;
  productosPreseleccionados?: Producto[];
  marcas: string[];
  proveedorFiltro?: string;
}

export function NuevoPedidoModal({
  open,
  onClose,
  productosPreseleccionados = [],
  marcas,
  proveedorFiltro = "",
}: NuevoPedidoModalProps) {
  const [proveedor, setProveedor] = useState("");
  const [proveedorFijo, setProveedorFijo] = useState(false);
  const [marca, setMarca] = useState("");
  const [fecha, setFecha] = useState("");
  const [notas, setNotas] = useState("");
  const [items, setItems] = useState<ItemPedido[]>([]);
  const [procesando, setProcesando] = useState(false);

  useEffect(() => {
    if (open) {
      setItems(
        productosPreseleccionados.map((p) => ({ producto: p, cantidad: 1 })),
      );
      setFecha(getFechaHoy());

      const provDetectado =
        productosPreseleccionados[0]?.proveedor?.trim() ||
        proveedorFiltro.trim() ||
        "";
      setProveedor(provDetectado);
      setProveedorFijo(provDetectado.length > 0);
    }
  }, [open, productosPreseleccionados, proveedorFiltro]);

  const handleClose = () => {
    setProveedor("");
    setProveedorFijo(false);
    setMarca("");
    setFecha("");
    setNotas("");
    setItems([]);
    onClose();
  };

  const handleCantidadChange = (index: number, delta: number) => {
    setItems((prev) =>
      prev.map((item, i) =>
        i === index
          ? { ...item, cantidad: Math.max(1, item.cantidad + delta) }
          : item,
      ),
    );
  };

  const handleCantidadDirecta = (index: number, val: string) => {
    const n = parseInt(val, 10);
    if (!isNaN(n) && n >= 1) {
      setItems((prev) =>
        prev.map((item, i) => (i === index ? { ...item, cantidad: n } : item)),
      );
    }
  };

  const handleRemove = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleGuardarYGenerar = async () => {
    if (procesando) return;
    if (!proveedor.trim()) {
      notify.warning({
        title: "Proveedor requerido",
        description: "Selecciona o escribe el nombre del proveedor.",
        duration: 4000,
      });
      return;
    }
    if (items.length === 0) {
      notify.warning({
        title: "Sin productos",
        description: "Agrega al menos un producto al pedido.",
        duration: 4000,
      });
      return;
    }
    if (!fecha) {
      notify.warning({
        title: "Fecha requerida",
        description: "Selecciona la fecha del pedido.",
        duration: 4000,
      });
      return;
    }

    setProcesando(true);
    try {
      const res = await api.guardarPedido({
        proveedor: proveedor.trim(),
        marca: marca.trim() || undefined,
        notas: notas.trim() || undefined,
        items: items.map((i) => ({
          producto_id: i.producto.id,
          cantidad_pedida: i.cantidad,
          precio_estimado: undefined,
        })),
      });

      if (!res.success) {
        notify.error({
          title: "Error al guardar",
          description: res.message,
          duration: 6000,
        });
        return;
      }

      const nuevoIdPedido = res.data?.toString() || "";
      const doc = new jsPDF();

      try {
        const logoBase64 = await getPdfLogoBase64();
        if (logoBase64) {
          doc.addImage(logoBase64, "PNG", 14, 10, 40, 40);
        }
      } catch (e) {
        console.warn("No se pudo cargar el logo:", e);
      }

      doc.setFontSize(22);
      doc.setTextColor(192, 57, 43);
      doc.text("Ferretería Torre Fuerte", 60, 24);

      doc.setFontSize(14);
      doc.setTextColor(80, 80, 80);
      doc.text(`Orden de Pedido #${nuevoIdPedido}`, 60, 32);

      doc.setFontSize(11);
      const rawTime = new Date().toLocaleTimeString("es-MX", {
        hour12: false,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      const timeStr = rawTime.replace(/:/g, "");

      doc.text(`Fecha: ${fecha} ${rawTime}`, 196, 24, { align: "right" });
      doc.text(`Proveedor: ${proveedor.trim()}`, 60, 40);
      doc.text(`Marca: ${marca.trim() || "N/A"}`, 60, 46);

      const tableData = items.map((item, index) => [
        index + 1,
        item.producto.nombre,
        item.producto.codigo_interno ?? item.producto.id,
        item.cantidad,
      ]);

      autoTable(doc, {
        startY: 55,
        head: [["#", "Producto", "Código", "Cantidad Pedida"]],
        body: tableData,
        theme: "striped",
        headStyles: { fillColor: [192, 57, 43] },
        styles: { fontSize: 10 },
        columnStyles: {
          0: { cellWidth: 10 },
          3: { halign: "center", fontStyle: "bold" },
        },
      });

      if (notas.trim()) {
        const finalY = (doc as any).lastAutoTable.finalY + 10;
        doc.setFontSize(10);
        doc.setTextColor(50, 50, 50);
        doc.text("Notas:", 14, finalY);
        doc.setFontSize(9);
        const splitNotas = doc.splitTextToSize(notas.trim(), 180);
        doc.text(splitNotas, 14, finalY + 5);
      }

      doc.save(
        `Pedido_${nuevoIdPedido}_${proveedor.trim().replace(/\s+/g, "_")}_${fecha.replace(/\//g, "-")}_${timeStr}.pdf`,
      );

      notify.success({
        title: "Pedido Registrado",
        description: `El pedido #${nuevoIdPedido} se guardó y exportó correctamente.`,
        duration: 5000,
      });

      handleClose();
    } catch {
      notify.error({
        title: "Error al generar pedido",
        description: "Ocurrió un problema inesperado.",
        duration: 6000,
      });
    } finally {
      setProcesando(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="3xl"
      title="Nueva Orden de Pedido"
      subtitle="Genera una lista de reabastecimiento para tu proveedor"
      icon={
        <div className="w-10 h-10 rounded-xl bg-violet-500/12 border border-violet-500/25 flex items-center justify-center">
          <ShoppingCart className="w-5 h-5 text-violet-300" />
        </div>
      }
      bodyClassName="p-5 sm:p-6"
      footerLeft={
        <p className="text-xs text-slate-500">
          {items.length} producto(s) · PDF con logo TorreFuerte
        </p>
      }
      footer={
        <>
          <button
            type="button"
            onClick={handleClose}
            disabled={procesando}
            className="px-4 py-2 rounded-xl bg-[#14141E] hover:bg-white/[0.08] border border-white/12 text-slate-200 text-sm font-semibold transition-colors disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleGuardarYGenerar}
            disabled={procesando}
            className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white border border-violet-400/30 text-sm font-bold flex items-center gap-2 transition-colors disabled:opacity-50"
          >
            {procesando ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {procesando ? "Procesando..." : "Guardar y Generar PDF"}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {/* Proveedor y marca */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">
              Proveedor {!proveedorFijo && <span className="text-rose-400">*</span>}
            </label>
            {proveedorFijo ? (
              <div className="w-full bg-[#0A0A10] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-slate-200 select-none cursor-not-allowed truncate">
                {proveedor}
              </div>
            ) : (
              <input
                type="text"
                value={proveedor}
                onChange={(e) => setProveedor(e.target.value)}
                className="w-full glass-input rounded-xl px-3.5 py-2.5 text-sm"
                placeholder="Nombre del proveedor"
              />
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">
              Marca
            </label>
            <input
              list="marcas-list"
              value={marca}
              onChange={(e) => setMarca(e.target.value)}
              className="w-full glass-input rounded-xl px-3.5 py-2.5 text-sm"
              placeholder="Marca (opcional)"
            />
            <datalist id="marcas-list">
              {marcas.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </div>
        </div>

        {/* Fecha */}
        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">
            Fecha del Pedido <span className="text-rose-400">*</span>
          </label>
          <DatePicker value={fecha} onChange={setFecha} className="w-full" />
        </div>

        {/* Lista de productos */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-white">
              Productos a Pedir{" "}
              <span className="text-slate-400 font-normal">
                ({items.length})
              </span>
            </h3>
          </div>

          {items.length === 0 ? (
            <div className="py-10 flex flex-col items-center gap-2 text-slate-500 border border-dashed border-white/10 rounded-xl bg-[#0A0A10]/60">
              <ShoppingCart className="w-8 h-8 opacity-40" />
              <p className="text-sm">No hay productos en el pedido.</p>
              <p className="text-xs">
                Selecciona productos desde la tabla principal.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-white/[0.08] bg-[#0A0A10] overflow-x-auto custom-scrollbar">
              <table className="w-full text-sm text-left whitespace-nowrap">
                <thead className="text-xs text-slate-400 uppercase bg-white/[0.02] border-b border-white/[0.08]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Producto</th>
                    <th className="px-4 py-3 font-semibold">Stock</th>
                    <th className="px-4 py-3 font-semibold">Cantidad</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {items.map((item, index) => (
                    <tr
                      key={item.producto.id}
                      className="hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="px-4 py-3">
                        <div className="flex flex-col">
                          <span className="font-medium text-slate-100">
                            {item.producto.nombre}
                          </span>
                          <span className="text-xs text-slate-500 font-mono mt-0.5">
                            {item.producto.codigo_interno ??
                              `#${item.producto.id}`}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-xs font-bold font-mono border tabular-nums ${
                            item.producto.stock <= 0
                              ? "bg-rose-500/12 text-rose-400 border-rose-500/30"
                              : "bg-amber-500/12 text-amber-300 border-amber-500/30"
                          }`}
                        >
                          {item.producto.stock}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCantidadChange(index, -1)}
                            className="w-7 h-7 rounded-lg bg-[#14141E] hover:bg-white/[0.08] border border-white/10 flex items-center justify-center transition-colors"
                          >
                            <Minus className="w-3 h-3 text-slate-200" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            value={item.cantidad}
                            onChange={(e) =>
                              handleCantidadDirecta(index, e.target.value)
                            }
                            className="w-14 text-center glass-input rounded-lg py-1 text-sm font-mono font-bold [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleCantidadChange(index, 1)}
                            className="w-7 h-7 rounded-lg bg-[#14141E] hover:bg-white/[0.08] border border-white/10 flex items-center justify-center transition-colors"
                          >
                            <Plus className="w-3 h-3 text-slate-200" />
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemove(index)}
                          className="p-1.5 text-rose-400 hover:bg-rose-500/12 rounded-lg transition-colors"
                          title="Quitar del pedido"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Notas */}
        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">
            Notas adicionales (Opcional)
          </label>
          <textarea
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            className="w-full glass-input rounded-xl px-3.5 py-2.5 text-sm resize-none h-20"
            placeholder="Instrucciones especiales, condiciones de entrega, etc."
          />
        </div>
      </div>
    </Modal>
  );
}
