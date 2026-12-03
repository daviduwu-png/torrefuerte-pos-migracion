import { useState, useEffect, useCallback } from "react";
import { CheckCircle, Clock, Package, Eye, Filter, FileDown, Send, XCircle } from "lucide-react";
import { api, PedidoProveedor } from "../../../../../api/tauri";
import { notify } from "../../../../../utils/sileo";
import { Select } from "../../../../../components/ui/Select";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { getPdfLogoBase64 } from "../../../../../utils/pdfLogo";
import DetallePedidoModal from "./DetallePedidoModal";

interface HistorialPedidosProps {
  isActive?: boolean;
}

export default function HistorialPedidos({ isActive = true }: HistorialPedidosProps) {
  const [pedidos, setPedidos] = useState<PedidoProveedor[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtroEstado, setFiltroEstado] = useState<string>("");
  const [filtroProveedor, setFiltroProveedor] = useState<string>("");
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedPedidoId, setSelectedPedidoId] = useState<number | null>(null);
  const [proveedores, setProveedores] = useState<string[]>([]);

  useEffect(() => {
    api.obtenerProveedores().then((res) => {
      if (res.success && res.data) setProveedores(res.data);
    });
  }, []);

  const opcionesFiltro = [
    { value: "", label: "Todos los estados" },
    { value: "pendiente", label: "Pendientes" },
    { value: "enviado", label: "Enviados" },
    { value: "recibido", label: "Recibidos" },
    { value: "cancelado", label: "Cancelados" },
  ];

  const cargarPedidos = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listarPedidos(filtroProveedor || undefined, filtroEstado || undefined);
      if (res.success && res.data) {
        setPedidos(res.data);
      }
    } catch (error) {
      console.error(error);
      notify.error({ title: "Error", description: "No se pudieron cargar los pedidos." });
    } finally {
      setLoading(false);
    }
  }, [filtroEstado, filtroProveedor]);

  useEffect(() => {
    if (isActive) {
      cargarPedidos();
    }
  }, [cargarPedidos, isActive]);

  const verDetalles = (id: number) => {
    setSelectedPedidoId(id);
    setModalOpen(true);
  };

  const handleReimprimirPDF = async (p: PedidoProveedor) => {
    try {
      const res = await api.obtenerPedido(p.id);
      if (res.success && res.data) {
        const pedidoData = res.data;
        const fechaPedido = new Date(p.fecha);
        const timeStr = fechaPedido.toLocaleTimeString("es-MX", { hour12: false, hour: '2-digit', minute:'2-digit', second:'2-digit' }).replace(/:/g, "");
        const dateStr = fechaPedido.toLocaleDateString("es-MX").replace(/\//g, "-");
        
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
        doc.text(`Orden de Pedido #${p.id}`, 60, 32);

        doc.setFontSize(11);
        const fechaFormat = new Date(p.fecha).toLocaleString("es-MX", { hour12: false });
        doc.text(`Fecha: ${fechaFormat}`, 196, 24, { align: "right" });
        doc.text(`Proveedor: ${p.proveedor}`, 60, 40);
        doc.text(`Marca: ${p.marca || "N/A"}`, 60, 46);

        const tableData = pedidoData.productos.map((item, index) => [
          index + 1,
          item.nombre,
          item.codigo_interno ?? item.producto_id,
          item.cantidad_pedida,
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

        if (p.notas) {
          const finalY = (doc as any).lastAutoTable.finalY + 10;
          doc.setFontSize(10);
          doc.setTextColor(50, 50, 50);
          doc.text("Notas:", 14, finalY);
          doc.setFontSize(9);
          const splitNotas = doc.splitTextToSize(p.notas, 180);
          doc.text(splitNotas, 14, finalY + 5);
        }

        doc.save(`Pedido_${p.id}_${p.proveedor.replace(/\s+/g, "_")}_${dateStr}_${timeStr}.pdf`);
        
        notify.success({ title: "Éxito", description: "El PDF se generó correctamente." });
      }
    } catch (e) {
      notify.error({ title: "Error", description: "No se pudo generar el documento PDF." });
    }
  };

  const estadoAccent =
    filtroEstado === "recibido"
      ? "emerald"
      : filtroEstado === "enviado"
        ? "sky"
        : filtroEstado === "pendiente"
          ? "amber"
          : filtroEstado === "cancelado"
            ? "rose"
            : "violet";

  return (
    <div className="flex flex-col lg:flex-row gap-4 lg:gap-6 lg:h-full min-h-0 flex-1 animate-in fade-in duration-300">
      {/* Sidebar (Left) */}
      <div className="bg-[#0E0E15] border border-white/[0.08] rounded-2xl shrink-0 w-full lg:w-72 xl:w-80 flex flex-col relative z-20">
        <div className="p-4 sm:p-5 flex flex-col gap-5 lg:h-full overflow-y-auto custom-scrollbar min-h-0">

          <div>
            <h3 className="text-[10px] font-bold text-slate-400 uppercase mb-3 tracking-widest flex items-center gap-2">
              <Filter className="w-3.5 h-3.5 text-violet-400" />
              Filtros de Búsqueda
            </h3>

            <div className="flex flex-col gap-4">
              {/* Proveedor */}
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5">
                  Proveedor
                </label>
                <Select
                  value={filtroProveedor}
                  onChange={setFiltroProveedor}
                  searchable
                  searchPlaceholder="Buscar proveedor..."
                  accent="violet"
                  className="w-full"
                  options={[
                    { value: "", label: "Todos los proveedores" },
                    ...proveedores.map((prov) => ({ value: prov, label: prov })),
                  ]}
                />
              </div>

              {/* Estado */}
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5">
                  Estado del Pedido
                </label>
                <Select
                  value={filtroEstado}
                  onChange={setFiltroEstado}
                  searchable={false}
                  accent={estadoAccent}
                  className="w-full"
                  options={opcionesFiltro}
                />
              </div>
            </div>
          </div>

          <div className="lg:mt-auto pt-4 border-t border-white/[0.08] flex flex-col gap-3">
            <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#0A0A10] border border-white/[0.08] rounded-xl">
              <span className="text-xs font-semibold text-slate-400">
                Total de Pedidos
              </span>
              <span className="text-sm font-bold text-white font-mono">
                {pedidos.length}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-[#0E0E15] rounded-2xl overflow-hidden border border-white/[0.08] flex-1 flex flex-col min-h-[360px] lg:min-h-0 relative z-10">
        <div className="flex-1 overflow-auto custom-scrollbar">
          {loading ? (
            <div className="flex items-center justify-center h-full min-h-[240px] text-slate-400 py-16">
              <div className="animate-spin w-7 h-7 border-2 border-white/10 border-t-violet-500 rounded-full mr-3" />
              Cargando pedidos...
            </div>
          ) : pedidos.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full min-h-[240px] text-slate-500 gap-3 py-16">
              <Package className="w-10 h-10 opacity-30" />
              <p className="text-sm">No se encontraron pedidos.</p>
            </div>
          ) : (
            <table className="w-full text-sm text-left whitespace-nowrap">
              <thead className="text-xs text-slate-400 uppercase bg-[#0A0A10] border-b border-white/[0.08] sticky top-0 z-10">
                <tr>
                  <th className="px-4 py-3.5 font-semibold">ID</th>
                  <th className="px-4 py-3.5 font-semibold">Proveedor</th>
                  <th className="px-4 py-3.5 font-semibold">Fecha</th>
                  <th className="px-4 py-3.5 font-semibold">Estado</th>
                  <th className="px-4 py-3.5 font-semibold">Items</th>
                  <th className="px-4 py-3.5 font-semibold text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {pedidos.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-white/[0.04] transition-colors"
                  >
                    <td className="px-4 py-3.5 font-mono text-slate-300 font-semibold">
                      #{p.id}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-100">
                      {p.proveedor}
                    </td>
                    <td className="px-4 py-3.5 text-slate-400 text-xs">
                      {new Date(p.fecha).toLocaleString("es-MX")}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                          p.estado === "recibido"
                            ? "bg-emerald-500/12 text-emerald-400 border-emerald-500/30"
                            : p.estado === "pendiente"
                              ? "bg-amber-500/12 text-amber-300 border-amber-500/30"
                              : p.estado === "cancelado"
                                ? "bg-rose-500/12 text-rose-400 border-rose-500/30"
                                : "bg-sky-500/12 text-sky-300 border-sky-500/30"
                        }`}
                      >
                        {p.estado === "recibido" && <CheckCircle className="w-3 h-3" />}
                        {p.estado === "pendiente" && <Clock className="w-3 h-3" />}
                        {p.estado === "enviado" && <Send className="w-3 h-3" />}
                        {p.estado === "cancelado" && <XCircle className="w-3 h-3" />}
                        {p.estado.charAt(0).toUpperCase() + p.estado.slice(1)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-slate-400 font-mono text-xs">
                      {p.total_items} artículos
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleReimprimirPDF(p)}
                          className="p-2 bg-sky-500/12 hover:bg-sky-500/20 text-sky-300 border border-sky-500/30 rounded-lg transition-colors"
                          title="Reimprimir PDF"
                        >
                          <FileDown className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => verDetalles(p.id)}
                          className="p-2 bg-[#14141E] hover:bg-violet-500/15 text-slate-200 hover:text-violet-300 border border-white/10 hover:border-violet-500/30 rounded-lg transition-colors"
                          title="Ver detalles"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <DetallePedidoModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setSelectedPedidoId(null);
        }}
        pedidoId={selectedPedidoId}
        onUpdate={cargarPedidos}
      />
    </div>
  );
}
