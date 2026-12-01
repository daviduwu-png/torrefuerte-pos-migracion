import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { CheckCircle, Clock, X, PlusSquare, Send, Minus, Plus } from "lucide-react";
import { api, PedidoConProductos } from "../../../../../api/tauri";
import { notify } from "../../../../../utils/sileo";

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
  const [modoRecepcion, setModoRecepcion] = useState(false);
  const [cantidadesRecepcion, setCantidadesRecepcion] = useState<
    Record<number, number>
  >({});

  useEffect(() => {
    if (isOpen && pedidoId) {
      cargarDetalles();
    }
  }, [isOpen, pedidoId]);

  const cargarDetalles = async () => {
    setLoading(true);
    setModoRecepcion(false);
    setCantidadesRecepcion({});
    try {
      const res = await api.obtenerPedido(pedidoId!);
      if (res.success && res.data) {
        setPedidoDetalle(res.data);
      } else {
        notify.error({
          title: "Error",
          description: "No se pudieron cargar los detalles del pedido.",
        });
      }
    } catch (error) {
      console.error(error);
      notify.error({
        title: "Error",
        description: "No se pudieron cargar los detalles del pedido.",
      });
    } finally {
      setLoading(false);
    }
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
    if (!pedidoDetalle) return;
    try {
      const items = pedidoDetalle.productos.map((p) => ({
        producto_id: p.producto_id,
        cantidad_recibida:
          cantidadesRecepcion[p.producto_id] ?? p.cantidad_pedida,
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
    }
  };

  const handleCancelarPedido = () => {
    if (!pedidoDetalle) return;
    notify.warning({
      title: "¿Cancelar Pedido?",
      description: `Esta acción no se puede deshacer.`,
      position: "top-center",
      button: {
        title: "Sí, Cancelar",
        onClick: async () => {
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
          }
        },
      },
    });
  };

  const handleMarcarEnviado = async () => {
    if (!pedidoDetalle) return;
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
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[900] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="bg-[#0E0E15] w-full max-w-3xl rounded-2xl shadow-2xl border border-white/[0.08] flex flex-col max-h-[90vh] overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-white/[0.08] bg-[#0A0A10] flex justify-between items-center gap-3 shrink-0">
          <h2 className="text-lg sm:text-xl font-bold text-white truncate">
            {pedidoDetalle
              ? `Pedido #${pedidoDetalle.pedido.id} - ${pedidoDetalle.pedido.proveedor}`
              : "Cargando..."}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/[0.06] rounded-lg transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto custom-scrollbar flex-1">
          {loading ? (
            <div className="flex justify-center items-center h-40">
              <div className="animate-spin w-8 h-8 border-2 border-white/10 border-t-violet-500 rounded-full" />
            </div>
          ) : pedidoDetalle ? (
            <div className="flex flex-col gap-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-[#0A0A10] border border-white/[0.08] p-4 rounded-xl">
                <div>
                  <span className="block text-xs font-semibold text-slate-400 mb-1">
                    Fecha
                  </span>
                  <span className="text-slate-100 font-medium">
                    {new Date(pedidoDetalle.pedido.fecha).toLocaleString("es-MX")}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-semibold text-slate-400 mb-1">
                    Estado
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${
                      pedidoDetalle.pedido.estado === "recibido"
                        ? "bg-emerald-500/12 text-emerald-400 border-emerald-500/30"
                        : pedidoDetalle.pedido.estado === "pendiente"
                          ? "bg-amber-500/12 text-amber-300 border-amber-500/30"
                          : pedidoDetalle.pedido.estado === "cancelado"
                            ? "bg-rose-500/12 text-rose-400 border-rose-500/30"
                            : "bg-sky-500/12 text-sky-300 border-sky-500/30"
                    }`}
                  >
                    {pedidoDetalle.pedido.estado === "recibido" && (
                      <CheckCircle className="w-3 h-3" />
                    )}
                    {pedidoDetalle.pedido.estado === "pendiente" && (
                      <Clock className="w-3 h-3" />
                    )}
                    {pedidoDetalle.pedido.estado === "enviado" && (
                      <Send className="w-3 h-3" />
                    )}
                    {pedidoDetalle.pedido.estado.charAt(0).toUpperCase() +
                      pedidoDetalle.pedido.estado.slice(1)}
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
                      {pedidoDetalle.productos.map((prod) => (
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
                          <td className="px-4 py-3 text-center font-bold font-mono text-amber-300">
                            {prod.cantidad_pedida}
                          </td>
                          <td className="px-4 py-3 text-center font-bold font-mono text-emerald-400">
                            {modoRecepcion ? (
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const actual =
                                      cantidadesRecepcion[prod.producto_id] !==
                                      undefined
                                        ? cantidadesRecepcion[prod.producto_id]
                                        : prod.cantidad_pedida;
                                    if (actual > 0) {
                                      setCantidadesRecepcion((prev) => ({
                                        ...prev,
                                        [prod.producto_id]: actual - 1,
                                      }));
                                    }
                                  }}
                                  className="p-1.5 rounded-lg bg-[#14141E] border border-white/10 text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <input
                                  type="number"
                                  min={0}
                                  value={
                                    cantidadesRecepcion[prod.producto_id] !==
                                    undefined
                                      ? cantidadesRecepcion[prod.producto_id]
                                      : prod.cantidad_pedida
                                  }
                                  onChange={(e) => {
                                    const val = parseInt(e.target.value);
                                    if (!isNaN(val) && val >= 0) {
                                      setCantidadesRecepcion((prev) => ({
                                        ...prev,
                                        [prod.producto_id]: val,
                                      }));
                                    } else if (e.target.value === "") {
                                      setCantidadesRecepcion((prev) => ({
                                        ...prev,
                                        [prod.producto_id]: 0,
                                      }));
                                    }
                                  }}
                                  className="w-14 px-2 py-1 glass-input rounded-lg text-center font-mono font-bold [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const actual =
                                      cantidadesRecepcion[prod.producto_id] !==
                                      undefined
                                        ? cantidadesRecepcion[prod.producto_id]
                                        : prod.cantidad_pedida;
                                    setCantidadesRecepcion((prev) => ({
                                      ...prev,
                                      [prod.producto_id]: actual + 1,
                                    }));
                                  }}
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
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center text-rose-400">
              Error al cargar pedido.
            </div>
          )}
        </div>

        <div className="px-5 sm:px-6 py-4 border-t border-white/[0.08] bg-[#0A0A10] flex flex-wrap justify-end gap-2.5 shrink-0">
          {modoRecepcion ? (
            <>
              <button
                onClick={() => setModoRecepcion(false)}
                className="px-4 py-2 rounded-xl bg-[#14141E] hover:bg-white/[0.08] border border-white/12 text-slate-200 transition-colors text-sm font-semibold whitespace-nowrap"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmarRecepcion}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400/30 flex items-center gap-2 transition-colors text-sm font-bold whitespace-nowrap"
              >
                <CheckCircle className="w-4 h-4 shrink-0" />
                Confirmar Ingreso
              </button>
            </>
          ) : (
            <>
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-[#14141E] hover:bg-white/[0.08] border border-white/12 text-slate-200 transition-colors text-sm font-semibold whitespace-nowrap"
              >
                Cerrar
              </button>
              {pedidoDetalle &&
                pedidoDetalle.pedido.estado !== "recibido" &&
                pedidoDetalle.pedido.estado !== "cancelado" && (
                  <button
                    onClick={handleCancelarPedido}
                    className="px-4 py-2 rounded-xl bg-rose-500/12 text-rose-400 hover:bg-rose-500/20 border border-rose-500/30 flex items-center gap-2 transition-colors text-sm font-bold whitespace-nowrap"
                  >
                    <X className="w-4 h-4 shrink-0" />
                    Cancelar Pedido
                  </button>
                )}
              {pedidoDetalle && pedidoDetalle.pedido.estado === "pendiente" && (
                <button
                  onClick={handleMarcarEnviado}
                  className="px-4 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/30 flex items-center gap-2 transition-colors text-sm font-bold whitespace-nowrap"
                >
                  <Send className="w-4 h-4 shrink-0" />
                  Marcar como Enviado
                </button>
              )}
              {pedidoDetalle &&
                pedidoDetalle.pedido.estado !== "recibido" &&
                pedidoDetalle.pedido.estado !== "cancelado" && (
                  <button
                    onClick={handleIniciarRecepcion}
                    className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white border border-violet-400/30 flex items-center gap-2 transition-colors text-sm font-bold whitespace-nowrap"
                  >
                    <PlusSquare className="w-4 h-4 shrink-0" />
                    Marcar como Recibido
                  </button>
                )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
