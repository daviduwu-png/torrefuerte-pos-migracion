import { useState, useEffect, useCallback } from "react";
import {
  CheckCircle,
  Clock,
  X,
  PlusSquare,
  Send,
  Minus,
  Plus,
  Truck,
  Loader2,
} from "lucide-react";
import { api, PedidoConProductos } from "../../../../../api/tauri";
import { Modal } from "../../../../../components/ui/Modal";
import { notify } from "../../../../../utils/sileo";
import { formatFechaHoraCorta } from "../../../../../utils/dateFormat";

interface DetallePedidoModalProps {
  isOpen: boolean;
  onClose: () => void;
  pedidoId: number | null;
  onUpdate: () => void;
}

export default function DetallePedidoModal({
  isOpen,
  onClose,
  pedidoId,
  onUpdate,
}: DetallePedidoModalProps) {
  const [pedidoDetalle, setPedidoDetalle] = useState<PedidoConProductos | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [modoRecepcion, setModoRecepcion] = useState(false);
  const [cantidadesRecepcion, setCantidadesRecepcion] = useState<
    Record<number, number>
  >({});

  const cargarDetalles = useCallback(async (id: number) => {
    setLoading(true);
    setModoRecepcion(false);
    setCantidadesRecepcion({});
    try {
      const res = await api.obtenerPedido(id);
      if (res.success && res.data) {
        setPedidoDetalle(res.data);
      } else {
        setPedidoDetalle(null);
        notify.error({
          title: "Error",
          description: "No se pudieron cargar los detalles del pedido.",
        });
      }
    } catch (error) {
      console.error(error);
      setPedidoDetalle(null);
      notify.error({
        title: "Error",
        description: "No se pudieron cargar los detalles del pedido.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen && pedidoId) {
      cargarDetalles(pedidoId);
    }
  }, [isOpen, pedidoId, cargarDetalles]);

  const getCantidadRecibida = (productoId: number, fallback: number) =>
    cantidadesRecepcion[productoId] ?? fallback;

  const setCantidadRecibida = (productoId: number, value: number) => {
    setCantidadesRecepcion((prev) => ({
      ...prev,
      [productoId]: Math.max(0, value),
    }));
  };

  const handleIniciarRecepcion = () => {
    if (!pedidoDetalle) return;
    const initialCantidades: Record<number, number> = {};
    pedidoDetalle.productos.forEach((p) => {
      initialCantidades[p.producto_id] = p.cantidad_pedida;
    });
    setCantidadesRecepcion(initialCantidades);
    setModoRecepcion(true);
  };

  const handleConfirmarRecepcion = async () => {
    if (!pedidoDetalle || procesando) return;
    setProcesando(true);
    try {
      const items = pedidoDetalle.productos.map((p) => ({
        producto_id: p.producto_id,
        cantidad_recibida: getCantidadRecibida(p.producto_id, p.cantidad_pedida),
      }));

      const res = await api.recibirPedido(pedidoDetalle.pedido.id, items);
      if (res.success) {
        notify.success({
          title: "Recepción confirmada",
          description:
            "Se ha actualizado el stock correctamente con las cantidades indicadas.",
        });
        onUpdate();
        onClose();
      } else {
        notify.error({ title: "Error", description: res.message });
      }
    } catch (error) {
      console.error(error);
      notify.error({
        title: "Error",
        description: "Ocurrió un error al recibir el pedido.",
      });
    } finally {
      setProcesando(false);
    }
  };

  const handleCancelarPedido = () => {
    if (!pedidoDetalle || procesando) return;
    notify.warning({
      title: "¿Cancelar Pedido?",
      description: "Esta acción no se puede deshacer.",
      position: "top-center",
      button: {
        title: "Sí, Cancelar",
        onClick: async () => {
          setProcesando(true);
          try {
            const res = await api.cambiarEstadoPedido(
              pedidoDetalle.pedido.id,
              "cancelado",
            );
            if (res.success) {
              notify.success({
                title: "Pedido cancelado",
                description: "El pedido se ha cancelado correctamente.",
              });
              onUpdate();
              onClose();
            } else {
              notify.error({ title: "Error", description: res.message });
            }
          } catch (error) {
            console.error(error);
            notify.error({
              title: "Error",
              description: "Ocurrió un error al cancelar el pedido.",
            });
          } finally {
            setProcesando(false);
          }
        },
      },
    });
  };

  const handleMarcarEnviado = async () => {
    if (!pedidoDetalle || procesando) return;
    setProcesando(true);
    try {
      const res = await api.cambiarEstadoPedido(
        pedidoDetalle.pedido.id,
        "enviado",
      );
      if (res.success) {
        notify.success({
          title: "Estado actualizado",
          description: "El pedido se marcó como Enviado.",
        });
        onUpdate();
        onClose();
      } else {
        notify.error({ title: "Error", description: res.message });
      }
    } catch (error) {
      console.error(error);
      notify.error({
        title: "Error",
        description: "Ocurrió un error al actualizar el estado.",
      });
    } finally {
      setProcesando(false);
    }
  };

  const estado = pedidoDetalle?.pedido.estado;
  const esEditable =
    pedidoDetalle !== null && estado !== "recibido" && estado !== "cancelado";

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      size="3xl"
      title={
        pedidoDetalle
          ? `Pedido #${pedidoDetalle.pedido.id}`
          : "Detalle de Pedido"
      }
      subtitle={
        pedidoDetalle
          ? `Proveedor: ${pedidoDetalle.pedido.proveedor}`
          : "Cargando información..."
      }
      icon={
        <div className="w-10 h-10 rounded-xl bg-violet-500/12 border border-violet-500/25 flex items-center justify-center">
          <Truck className="w-5 h-5 text-violet-300" />
        </div>
      }
      bodyClassName="p-5 sm:p-6"
      footer={
        modoRecepcion ? (
          <>
            <button
              type="button"
              onClick={() => setModoRecepcion(false)}
              disabled={procesando}
              className="px-4 py-2 rounded-xl bg-[#14141E] hover:bg-white/[0.08] border border-white/12 text-slate-200 transition-colors text-sm font-semibold whitespace-nowrap disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleConfirmarRecepcion}
              disabled={procesando}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white border border-emerald-400/30 flex items-center gap-2 transition-colors text-sm font-bold whitespace-nowrap"
            >
              {procesando ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <CheckCircle className="w-4 h-4 shrink-0" />
              )}
              {procesando ? "Confirmando..." : "Confirmar Ingreso"}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#14141E] hover:bg-white/[0.08] border border-white/12 text-slate-200 transition-colors text-sm font-semibold whitespace-nowrap"
            >
              Cerrar
            </button>
            {esEditable && (
              <button
                type="button"
                onClick={handleCancelarPedido}
                disabled={procesando}
                className="px-4 py-2 rounded-xl bg-rose-500/12 text-rose-400 hover:bg-rose-500/20 disabled:opacity-50 border border-rose-500/30 flex items-center gap-2 transition-colors text-sm font-bold whitespace-nowrap"
              >
                <X className="w-4 h-4 shrink-0" />
                Cancelar Pedido
              </button>
            )}
            {pedidoDetalle && estado === "pendiente" && (
              <button
                type="button"
                onClick={handleMarcarEnviado}
                disabled={procesando}
                className="px-4 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-50 text-sky-300 border border-sky-500/30 flex items-center gap-2 transition-colors text-sm font-bold whitespace-nowrap"
              >
                <Send className="w-4 h-4 shrink-0" />
                Marcar como Enviado
              </button>
            )}
            {esEditable && (
              <button
                type="button"
                onClick={handleIniciarRecepcion}
                disabled={procesando}
                className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 active:bg-violet-700 disabled:opacity-50 text-white border border-violet-400/30 flex items-center gap-2 transition-colors text-sm font-bold whitespace-nowrap"
              >
                <PlusSquare className="w-4 h-4 shrink-0" />
                Marcar como Recibido
              </button>
            )}
          </>
        )
      }
    >
      {loading ? (
        <div className="flex flex-col justify-center items-center py-14 gap-3">
          <Loader2 className="w-8 h-8 text-violet-400 animate-spin" />
          <p className="text-sm text-slate-400">Cargando pedido...</p>
        </div>
      ) : pedidoDetalle ? (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-[#0A0A10] border border-white/[0.08] p-4 rounded-xl">
            <div>
              <span className="block text-xs font-semibold text-slate-400 mb-1">
                Fecha
              </span>
              <span className="text-slate-100 font-medium tabular-nums">
                {formatFechaHoraCorta(pedidoDetalle.pedido.fecha)}
              </span>
            </div>
            <div>
              <span className="block text-xs font-semibold text-slate-400 mb-1">
                Estado
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${
                  estado === "recibido"
                    ? "bg-emerald-500/12 text-emerald-400 border-emerald-500/30"
                    : estado === "pendiente"
                      ? "bg-amber-500/12 text-amber-300 border-amber-500/30"
                      : estado === "cancelado"
                        ? "bg-rose-500/12 text-rose-400 border-rose-500/30"
                        : "bg-sky-500/12 text-sky-300 border-sky-500/30"
                }`}
              >
                {estado === "recibido" && <CheckCircle className="w-3 h-3" />}
                {estado === "pendiente" && <Clock className="w-3 h-3" />}
                {estado === "enviado" && <Send className="w-3 h-3" />}
                {estado
                  ? estado.charAt(0).toUpperCase() + estado.slice(1)
                  : ""}
              </span>
            </div>
            {pedidoDetalle.pedido.notas && (
              <div className="sm:col-span-2 pt-2 border-t border-white/[0.06]">
                <span className="block text-xs font-semibold text-slate-400 mb-1">
                  Notas
                </span>
                <span className="text-slate-200">
                  {pedidoDetalle.pedido.notas}
                </span>
              </div>
            )}
          </div>

          <div>
            <h3 className="text-sm font-bold text-white mb-2.5">
              Productos ({pedidoDetalle.productos.length})
            </h3>
            <div className="border border-white/[0.08] bg-[#0A0A10] rounded-xl overflow-x-auto custom-scrollbar">
              <table className="w-full text-sm text-left whitespace-nowrap">
                <thead className="text-xs text-slate-400 uppercase bg-white/[0.02] border-b border-white/[0.08]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Producto</th>
                    <th className="px-4 py-3 text-center font-semibold">
                      Cant. Pedida
                    </th>
                    <th className="px-4 py-3 text-center font-semibold">
                      Cant. Recibida
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {pedidoDetalle.productos.map((prod) => {
                    const cantActual = getCantidadRecibida(
                      prod.producto_id,
                      prod.cantidad_pedida,
                    );
                    return (
                      <tr
                        key={prod.producto_id}
                        className="hover:bg-white/[0.03] transition-colors"
                      >
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-100">
                            {prod.nombre}
                          </div>
                          <div className="text-xs text-slate-500 font-mono">
                            {prod.codigo_interno}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center font-bold font-mono text-amber-300 tabular-nums">
                          {prod.cantidad_pedida}
                        </td>
                        <td className="px-4 py-3 text-center font-bold font-mono text-emerald-400 tabular-nums">
                          {modoRecepcion ? (
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setCantidadRecibida(
                                    prod.producto_id,
                                    cantActual - 1,
                                  )
                                }
                                className="p-1.5 rounded-lg bg-[#14141E] border border-white/10 text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <input
                                type="number"
                                min={0}
                                value={cantActual}
                                onChange={(e) => {
                                  if (e.target.value === "") {
                                    setCantidadRecibida(prod.producto_id, 0);
                                    return;
                                  }
                                  const val = parseInt(e.target.value, 10);
                                  if (!isNaN(val) && val >= 0) {
                                    setCantidadRecibida(prod.producto_id, val);
                                  }
                                }}
                                className="w-14 px-2 py-1 glass-input rounded-lg text-center font-mono font-bold [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setCantidadRecibida(
                                    prod.producto_id,
                                    cantActual + 1,
                                  )
                                }
                                className="p-1.5 rounded-lg bg-[#14141E] border border-white/10 text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            prod.cantidad_recibida
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="text-center text-rose-400 py-8 text-sm">
          Error al cargar pedido.
        </div>
      )}
    </Modal>
  );
}
