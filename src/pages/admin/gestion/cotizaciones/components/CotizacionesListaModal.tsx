import { useState, useEffect, useCallback } from "react";
import {
  FileText,
  Loader2,
  Download,
  Trash2,
  CopyPlus,
  CheckCircle2,
  Clock,
  Send,
  XCircle,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { api, Cliente, Cotizacion } from "../../../../../api/tauri";
import { notify } from "../../../../../utils/sileo";
import { Select } from "../../../../../components/ui/Select";
import { Modal } from "../../../../../components/ui/Modal";
import { getPdfLogoBase64 } from "../../../../../utils/pdfLogo";

type EstadoCotizacion = "vigente" | "enviada" | "aprobada" | "cancelada";
type JewelAccent = "violet" | "emerald" | "amber" | "sky" | "rose";

interface CotizacionesListaModalProps {
  open: boolean;
  onClose: () => void;
  cliente?: Cliente | null;
}

function getEstadoAccent(estado: string): JewelAccent {
  switch (estado) {
    case "vigente":
      return "emerald";
    case "enviada":
      return "sky";
    case "aprobada":
      return "violet";
    case "cancelada":
      return "rose";
    default:
      return "violet";
  }
}

function getEstadoIcon(estado: string) {
  switch (estado) {
    case "vigente":
      return <Clock className="w-3.5 h-3.5 text-emerald-400" />;
    case "enviada":
      return <Send className="w-3.5 h-3.5 text-sky-400" />;
    case "aprobada":
      return <CheckCircle2 className="w-3.5 h-3.5 text-violet-400" />;
    case "cancelada":
      return <XCircle className="w-3.5 h-3.5 text-rose-400" />;
    default:
      return <FileText className="w-3.5 h-3.5 text-violet-400" />;
  }
}

function FiltroSelector({
  estado,
  onCambiar,
}: {
  estado: string;
  onCambiar: (est: string) => void;
}) {
  return (
    <Select
      size="sm"
      searchable={false}
      value={estado}
      onChange={onCambiar}
      accent={getEstadoAccent(estado)}
      icon={getEstadoIcon(estado)}
      className="w-44"
      options={[
        { value: "todas", label: "Todos los estados" },
        { value: "vigente", label: "Vigentes" },
        { value: "enviada", label: "Enviadas" },
        { value: "aprobada", label: "Aprobadas" },
        { value: "cancelada", label: "Canceladas" },
      ]}
    />
  );
}

function EstadoSelector({
  estado,
  onCambiar,
}: {
  estado: string;
  onCambiar: (est: EstadoCotizacion) => void;
}) {
  return (
    <Select
      size="sm"
      searchable={false}
      value={estado}
      onChange={(val) => onCambiar(val as EstadoCotizacion)}
      accent={getEstadoAccent(estado)}
      icon={getEstadoIcon(estado)}
      className="w-36"
      options={[
        { value: "vigente", label: "Vigente" },
        { value: "enviada", label: "Enviada" },
        { value: "aprobada", label: "Aprobada" },
        { value: "cancelada", label: "Cancelada" },
      ]}
    />
  );
}

export function CotizacionesListaModal({
  open,
  onClose,
  cliente = null,
}: CotizacionesListaModalProps) {
  const [cotizaciones, setCotizaciones] = useState<Cotizacion[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [filtroEstado, setFiltroEstado] = useState<string>("todas");

  const esVistaCliente = cliente !== null;

  const cargarCotizaciones = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listarCotizaciones(
        cliente?.id,
        undefined,
        "2000-01-01",
        "2100-12-31",
      );
      if (res.success && res.data) {
        setCotizaciones(res.data);
      } else {
        notify.error({
          title: "Error",
          description: "No se pudieron cargar las cotizaciones.",
        });
      }
    } catch {
      notify.error({
        title: "Error",
        description: "Error de conexión al cargar cotizaciones.",
      });
    } finally {
      setLoading(false);
    }
  }, [cliente?.id]);

  useEffect(() => {
    if (open) {
      setFiltroEstado("todas");
      cargarCotizaciones();
    } else {
      setCotizaciones([]);
      setBusyId(null);
    }
  }, [open, cargarCotizaciones]);

  const handleImprimir = async (id: number) => {
    if (busyId !== null) return;
    setBusyId(id);
    try {
      const res = await api.obtenerCotizacion(id);
      if (!res.success || !res.data) {
        notify.error({
          title: "Error",
          description: "No se encontró el detalle de la cotización.",
        });
        return;
      }

      const { cotizacion, productos } = res.data;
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
      doc.text(`Cotización #${id}`, 60, 32);

      doc.setFontSize(11);
      const fechaCot = new Date(cotizacion.fecha.replace(" ", "T"));
      const fechaFormateada = fechaCot.toLocaleDateString("es-MX", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
      const horaFormateada = fechaCot.toLocaleTimeString("es-MX", {
        hour12: false,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });

      let nombreClienteAMostrar = "Mostrador";
      if (cliente) {
        nombreClienteAMostrar = `CL-${String(cliente.id).padStart(3, "0")} - ${cliente.nombre}`;
      } else if (cotizacion.cliente_id) {
        try {
          const cliRes = await api.obtenerCliente(cotizacion.cliente_id);
          if (cliRes.success && cliRes.data) {
            nombreClienteAMostrar = `CL-${String(cliRes.data.id).padStart(3, "0")} - ${cliRes.data.nombre}`;
          }
        } catch {
          nombreClienteAMostrar = `CL-${String(cotizacion.cliente_id).padStart(3, "0")}`;
        }
      } else if (cotizacion.cliente_ref) {
        nombreClienteAMostrar = cotizacion.cliente_ref;
      }

      doc.text(`Fecha: ${fechaFormateada} ${horaFormateada}`, 196, 24, {
        align: "right",
      });
      doc.text(`Cliente: ${nombreClienteAMostrar}`, 60, 40);

      const tableData = productos.map((item, index) => [
        index + 1,
        item.nombre,
        item.codigo_interno || item.producto_id,
        `$${item.precio_unitario.toFixed(2)}`,
        item.cantidad,
        `$${item.subtotal.toFixed(2)}`,
      ]);

      autoTable(doc, {
        startY: 55,
        head: [
          ["#", "Producto", "Código", "Precio Unit.", "Cantidad", "Subtotal"],
        ],
        body: tableData,
        theme: "striped",
        headStyles: { fillColor: [192, 57, 43] },
        styles: { fontSize: 10 },
        columnStyles: {
          0: { cellWidth: 10 },
          3: { halign: "right" },
          4: { halign: "center" },
          5: { halign: "right" },
        },
      });

      const finalY = (doc as any).lastAutoTable.finalY + 10;
      doc.setFontSize(14);
      doc.setTextColor(0, 0, 0);
      doc.text(
        `Total de Cotización: $${cotizacion.total.toFixed(2)}`,
        14,
        finalY,
      );

      const fechaArchivo = fechaFormateada.replace(/\//g, "-");
      const timeStr = horaFormateada.replace(/:/g, "");
      const idClienteFormat = cliente
        ? `CL-${String(cliente.id).padStart(3, "0")}`
        : cotizacion.cliente_id
          ? `CL-${String(cotizacion.cliente_id).padStart(3, "0")}`
          : "Mostrador";

      doc.save(
        `Cotizacion_${id}_${idClienteFormat}_${fechaArchivo}_${timeStr}.pdf`,
      );

      notify.success({
        title: "Éxito",
        description: "El PDF se generó correctamente.",
      });
    } catch (error) {
      console.error(error);
      notify.error({
        title: "Error",
        description: "Ocurrió un error al generar el PDF.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleEliminar = (id: number) => {
    notify.warning({
      title: "¿Eliminar cotización?",
      description: "Esta acción no se puede deshacer.",
      button: {
        title: "Sí, eliminar",
        onClick: async () => {
          setBusyId(id);
          try {
            const res = await api.eliminarCotizacion(id);
            if (res.success) {
              notify.success({
                title: "Eliminada",
                description: "Cotización eliminada correctamente.",
              });
              setCotizaciones((prev) => prev.filter((c) => c.id !== id));
            } else {
              notify.error({ title: "Error", description: res.message });
            }
          } catch {
            notify.error({ title: "Error", description: "Fallo de conexión." });
          } finally {
            setBusyId(null);
          }
        },
      },
    });
  };

  const handleCambiarEstado = async (
    id: number,
    nuevoEstado: EstadoCotizacion,
  ) => {
    try {
      const res = await api.cambiarEstadoCotizacion(id, nuevoEstado);
      if (res.success) {
        notify.success({
          title: "Estado actualizado",
          description: "El estado se guardó correctamente.",
        });
        setCotizaciones((prev) =>
          prev.map((c) => (c.id === id ? { ...c, estado: nuevoEstado } : c)),
        );
      } else {
        notify.error({ title: "Error", description: res.message });
      }
    } catch {
      notify.error({ title: "Error", description: "Fallo de conexión." });
    }
  };

  const handleCargarAlCarrito = async (id: number) => {
    if (busyId !== null) return;
    setBusyId(id);
    try {
      const res = await api.obtenerCotizacion(id);
      if (!res.success || !res.data) {
        notify.error({
          title: "Error",
          description: "No se pudo obtener la cotización.",
        });
        return;
      }

      const { productos, cotizacion } = res.data;
      const resultados = await Promise.all(
        productos.map(async (p) => {
          const pRes = await api.obtenerProducto(p.producto_id);
          if (pRes.success && pRes.data) {
            return {
              id: p.producto_id,
              producto: pRes.data,
              cantidad: p.cantidad,
              precioUnitario: p.precio_unitario,
            };
          }
          return null;
        }),
      );

      const items = resultados.filter(
        (item): item is NonNullable<typeof item> => item !== null,
      );

      localStorage.setItem(
        "cotizacion_a_cargar",
        JSON.stringify({
          clienteId: cotizacion.cliente_id,
          items,
        }),
      );
      window.dispatchEvent(
        new CustomEvent("cambiarTabGestion", { detail: "cotizaciones" }),
      );
      onClose();
    } catch {
      notify.error({
        title: "Error",
        description: "Ocurrió un error al cargar la cotización.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const filtradas = cotizaciones.filter(
    (c) => filtroEstado === "todas" || c.estado === filtroEstado,
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="3xl"
      title={
        esVistaCliente
          ? "Cotizaciones Guardadas"
          : "Historial de Cotizaciones"
      }
      subtitle={
        esVistaCliente
          ? `Cliente: ${cliente.nombre}`
          : `${cotizaciones.length} ${cotizaciones.length === 1 ? "cotización registrada" : "cotizaciones registradas"}`
      }
      icon={
        <div className="w-10 h-10 rounded-xl bg-violet-500/12 border border-violet-500/25 flex items-center justify-center">
          <FileText className="w-5 h-5 text-violet-300" />
        </div>
      }
      headerRight={
        <FiltroSelector estado={filtroEstado} onCambiar={setFiltroEstado} />
      }
      bodyClassName="p-5 min-h-[300px]"
    >
      {loading ? (
        <div className="flex flex-col items-center justify-center py-14 gap-3">
          <Loader2 className="w-8 h-8 text-violet-400 animate-spin" />
          <p className="text-sm text-slate-400">Cargando cotizaciones...</p>
        </div>
      ) : cotizaciones.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-14 gap-3 text-center">
          <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center">
            <FileText className="w-6 h-6 text-slate-500" />
          </div>
          <p className="text-slate-400 text-sm">
            {esVistaCliente
              ? "Este cliente no tiene cotizaciones guardadas."
              : "No hay cotizaciones registradas."}
          </p>
        </div>
      ) : filtradas.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-14 gap-3 text-center">
          <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center">
            <FileText className="w-6 h-6 text-slate-500" />
          </div>
          <p className="text-slate-400 text-sm">
            No hay cotizaciones para el estado seleccionado.
          </p>
          <button
            type="button"
            onClick={() => setFiltroEstado("todas")}
            className="text-xs font-semibold text-violet-300 hover:text-violet-200 underline underline-offset-4 transition-colors"
          >
            Mostrar todos los estados
          </button>
        </div>
      ) : (
        <div className="grid gap-3">
          {filtradas.map((cotizacion) => {
            const isBusy = busyId === cotizacion.id;
            return (
              <div
                key={cotizacion.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-[#14141E] border border-white/[0.08] rounded-xl hover:border-white/[0.15] transition-colors gap-4"
              >
                <div className="flex flex-col min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5 mb-1.5">
                    <span className="text-sm font-bold text-white font-mono">
                      Folio #{cotizacion.id}
                    </span>
                    <EstadoSelector
                      estado={cotizacion.estado}
                      onCambiar={(est) =>
                        handleCambiarEstado(cotizacion.id, est)
                      }
                    />
                  </div>
                  <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2 tabular-nums">
                    <span>
                      {new Date(
                        cotizacion.fecha.replace(" ", "T"),
                      ).toLocaleDateString("es-MX", {
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    {cotizacion.notas && (
                      <>
                        <span className="w-1 h-1 bg-slate-600 rounded-full" />
                        <span className="truncate max-w-[240px]">
                          {cotizacion.notas}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between sm:justify-end gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/[0.06]">
                  {!esVistaCliente && (
                    <div className="sm:text-right">
                      <p className="text-xs font-semibold text-slate-300 font-mono">
                        {cotizacion.cliente_id
                          ? `CL-${String(cotizacion.cliente_id).padStart(3, "0")}`
                          : cotizacion.cliente_ref
                            ? `Ref: ${cotizacion.cliente_ref}`
                            : "Mostrador"}
                      </p>
                    </div>
                  )}

                  <div className="sm:text-right">
                    <p className="text-[11px] text-slate-400 mb-0.5">Total</p>
                    <p className="font-bold text-white font-mono tabular-nums">
                      ${cotizacion.total.toFixed(2)}
                    </p>
                  </div>

                  <div className="w-px h-8 bg-white/[0.08] hidden sm:block" />

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => handleCargarAlCarrito(cotizacion.id)}
                      className="p-2 bg-violet-500/12 hover:bg-violet-500/20 disabled:opacity-40 text-violet-300 rounded-lg transition-colors border border-violet-500/30"
                      title="Cargar al generador"
                    >
                      {isBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <CopyPlus className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => handleImprimir(cotizacion.id)}
                      className="p-2 bg-white/[0.05] hover:bg-white/[0.1] disabled:opacity-40 text-slate-200 rounded-lg transition-colors border border-white/10"
                      title="Exportar/Imprimir PDF"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => handleEliminar(cotizacion.id)}
                      className="p-2 bg-rose-500/12 hover:bg-rose-500/20 disabled:opacity-40 text-rose-400 rounded-lg transition-colors border border-rose-500/30"
                      title="Eliminar cotización"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}

