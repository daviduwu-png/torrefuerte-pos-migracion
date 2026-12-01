import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { X, Save, DollarSign, CheckCircle, Package } from "lucide-react";
import {
  api,
  ApartadoConProductos,
  ApartadoProducto,
} from "../../../../../api/tauri";
import { notify } from "../../../../../utils/sileo";
import { StyledSwal } from "../../../../../utils/swal";

interface ApartadoDetalleModalProps {
  apartadoId: number;
  onClose: () => void;
  onApartadoActualizado: () => void;
}

export function ApartadoDetalleModal({
  apartadoId,
  onClose,
  onApartadoActualizado,
}: ApartadoDetalleModalProps) {
  const [data, setData] = useState<ApartadoConProductos | null>(null);
  const [loading, setLoading] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [modoAbono, setModoAbono] = useState(false);
  const [montoAbono, setMontoAbono] = useState("");
  const [metodoPago, setMetodoPago] = useState("Efectivo");

  // Load details
  useEffect(() => {
    let mounted = true;
    api.obtenerApartado(apartadoId).then((res) => {
      if (mounted) {
        if (res.success && res.data) setData(res.data);
        else {
          notify.error({
            title: "Error",
            description: "No se pudo cargar el apartado.",
          });
          onClose();
        }
        setLoading(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, [apartadoId, onClose]);

  const handleAbonar = async () => {
    const monto = parseFloat(montoAbono);
    if (isNaN(monto) || monto <= 0) {
      return notify.warning({
        title: "Inválido",
        description: "Ingresa un monto válido.",
      });
    }
    if (!data) return;
    if (monto > data.apartado.monto_pendiente) {
      return notify.warning({
        title: "Monto excedido",
        description: "El abono supera el monto pendiente.",
      });
    }

    setProcesando(true);
    try {
      const res = await api.abonarApartado({
        apartado_id: apartadoId,
        monto,
        metodo_pago: metodoPago,
      });

      if (res.success) {
        notify.success({ title: "Abono exitoso", description: res.message });
        onApartadoActualizado();
        onClose();
      } else {
        notify.error({ title: "Error", description: res.message });
      }
    } catch (e) {
      notify.error({ title: "Error", description: "Fallo de conexión." });
    } finally {
      setProcesando(false);
    }
  };

  const handleCancelar = () => {
    notify.warning({
      title: "¿Estás seguro?",
      description: "Esta acción cancelará el apartado permanentemente y devolverá los productos al stock.",
      button: {
        title: "Sí, cancelar",
        onClick: async () => {
          setProcesando(true);
          try {
            const res = await api.cancelarApartado(apartadoId);
            if (res.success) {
              notify.success({ title: "Cancelado", description: "Apartado cancelado con éxito." });
              onApartadoActualizado();
              onClose();
            } else {
              notify.error({ title: "Error", description: res.message });
            }
          } catch (e) {
            notify.error({ title: "Error", description: "Fallo de conexión." });
          } finally {
            setProcesando(false);
          }
        },
      },
    });
  };

  const handleLiquidar = async () => {
    const result = await StyledSwal.fire({
      title: "¿Liquidar apartado?",
      text: "Selecciona el método de pago para generar el ticket de venta final:",
      icon: "question",
      input: "select",
      inputOptions: {
        Efectivo: "Efectivo",
        Tarjeta: "Tarjeta",
        Transferencia: "Transferencia",
      },
      inputValue: metodoPago || "Efectivo",
      showCancelButton: true,
      confirmButtonText: "Confirmar Liquidación",
      cancelButtonText: "Cancelar",
    });

    if (!result.isConfirmed || !result.value) return;
    const metodo = String(result.value);

    setProcesando(true);
    try {
      const res = await api.liquidarApartado(apartadoId, metodo);
      if (res.success && res.data) {
        notify.success({
          title: "Liquidado",
          description: "Ticket generado correctamente.",
        });

        // Imprimir el ticket generado
        try {
          await api.imprimirTicket(res.data, undefined, true);
        } catch (e) {
          console.error("Error al imprimir:", e);
          notify.error({
            title: "Error de impresión",
            description: "No se pudo imprimir el ticket automáticamente.",
          });
        }

        onApartadoActualizado();
        onClose();
      } else {
        notify.error({ title: "Error", description: res.message });
      }
    } catch {
      notify.error({ title: "Error", description: "Error de conexión" });
    } finally {
      setProcesando(false);
    }
  };

  if (loading || !data)
    return createPortal(
      <div className="fixed inset-0 z-[900] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
        <div className="w-10 h-10 border-4 border-violet-500 border-t-transparent rounded-full animate-spin" />
      </div>,
      document.body,
    );

  const { apartado, productos, abonos } = data;

  const metodoStyles: Record<string, string> = {
    Efectivo: "bg-emerald-500/15 border-emerald-500/40 text-emerald-300",
    Tarjeta: "bg-sky-500/15 border-sky-500/40 text-sky-300",
    Transferencia: "bg-violet-500/15 border-violet-500/40 text-violet-300",
  };

  return createPortal(
    <div className="fixed inset-0 z-[900] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-3xl bg-[#0E0E15] border border-white/[0.08] rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-[#0A0A10]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 bg-violet-500/15 border border-violet-500/30 text-violet-400 rounded-xl shrink-0">
              <Package className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-white leading-tight">
                Apartado #{apartado.id}
              </h2>
              <p className="text-xs text-slate-400 truncate mt-0.5">
                Cliente: {apartado.cliente_nombre}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-white/[0.06] rounded-lg transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-5 sm:p-6 space-y-6">
          {/* Status & Totals */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-[#0A0A10] p-4 rounded-xl border border-white/[0.08]">
              <p className="text-xs text-slate-400 font-medium">Estado</p>
              <div className="mt-1.5">
                {apartado.estado === "activo" && (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/12 text-amber-300 border border-amber-500/30">
                    ACTIVO
                  </span>
                )}
                {apartado.estado === "cancelado" && (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500/12 text-rose-400 border border-rose-500/30">
                    CANCELADO
                  </span>
                )}
                {apartado.estado === "liquidado" && (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/12 text-emerald-400 border border-emerald-500/30">
                    LIQUIDADO
                  </span>
                )}
              </div>
            </div>
            <div className="bg-[#0A0A10] p-4 rounded-xl border border-white/[0.08]">
              <p className="text-xs text-slate-400 font-medium">Total</p>
              <p className="text-xl font-bold text-white mt-1 font-mono">
                ${apartado.total.toFixed(2)}
              </p>
            </div>
            <div className="bg-[#0A0A10] p-4 rounded-xl border border-white/[0.08] relative overflow-hidden">
              <p className="text-xs text-slate-400 font-medium">
                Monto Pendiente
              </p>
              <p className="text-xl font-black text-rose-400 mt-1 font-mono">
                ${apartado.monto_pendiente.toFixed(2)}
              </p>
            </div>
          </div>

          {/* Products Table */}
          <div>
            <h3 className="text-sm font-bold text-white mb-3">
              Productos Apartados
            </h3>
            <div className="bg-[#0A0A10] rounded-xl border border-white/[0.08] overflow-x-auto custom-scrollbar">
              <table className="w-full text-sm text-left whitespace-nowrap">
                <thead className="text-xs text-slate-400 bg-white/[0.02] border-b border-white/[0.08] uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Código</th>
                    <th className="px-4 py-3 font-semibold">Producto</th>
                    <th className="px-4 py-3 text-right font-semibold">Cant.</th>
                    <th className="px-4 py-3 text-right font-semibold">Precio</th>
                    <th className="px-4 py-3 text-right font-semibold">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {productos.map((prod: ApartadoProducto) => (
                    <tr
                      key={prod.producto_id}
                      className="hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="px-4 py-3 text-slate-400 font-mono text-xs">
                        {prod.codigo_interno || "-"}
                      </td>
                      <td className="px-4 py-3 text-slate-100 font-medium">
                        {prod.nombre}
                      </td>
                      <td className="px-4 py-3 text-right text-white font-mono">
                        {prod.cantidad}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-300 font-mono">
                        ${prod.precio_unitario.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-right text-emerald-400 font-bold font-mono">
                        ${prod.subtotal.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Historial de Abonos Table */}
          {abonos && abonos.length > 0 && (
            <div>
              <h3 className="text-sm font-bold text-white mb-3">
                Historial de Pagos
              </h3>
              <div className="bg-[#0A0A10] rounded-xl border border-white/[0.08] overflow-x-auto custom-scrollbar">
                <table className="w-full text-sm text-left whitespace-nowrap">
                  <thead className="text-xs text-slate-400 bg-white/[0.02] border-b border-white/[0.08] uppercase">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Fecha</th>
                      <th className="px-4 py-3 font-semibold">Método</th>
                      <th className="px-4 py-3 font-semibold">Notas</th>
                      <th className="px-4 py-3 text-right font-semibold">Monto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {abonos.map((abono) => (
                      <tr key={abono.id} className="hover:bg-white/[0.03] transition-colors">
                        <td className="px-4 py-3 text-slate-300 text-xs">
                          {new Date(
                            abono.fecha.replace(" ", "T"),
                          ).toLocaleDateString("es-MX", {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2.5 py-1 bg-[#14141E] text-slate-200 rounded-md text-xs border border-white/10 font-semibold uppercase">
                            {abono.metodo_pago}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-400 text-xs">
                          {abono.notas || "—"}
                        </td>
                        <td className="px-4 py-3 text-right text-emerald-400 font-bold font-mono">
                          ${abono.monto.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Actions Section */}
          {apartado.estado === "activo" && !modoAbono && (
            <div className="flex flex-wrap justify-end gap-3 pt-4 border-t border-white/[0.08]">
              <button
                onClick={handleCancelar}
                disabled={procesando}
                className="px-5 py-2.5 bg-rose-500/12 hover:bg-rose-500/20 text-rose-400 font-bold rounded-xl border border-rose-500/30 flex items-center gap-2 transition-colors text-sm"
              >
                <X className="w-4 h-4" />
                Cancelar Apartado
              </button>
              {apartado.monto_pendiente > 0 && (
                <button
                  onClick={() => setModoAbono(true)}
                  className="px-5 py-2.5 bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white border border-violet-400/30 font-bold rounded-xl flex items-center gap-2 transition-colors text-sm"
                >
                  <DollarSign className="w-4 h-4" />
                  Registrar Abono
                </button>
              )}
            </div>
          )}

          {modoAbono && (
            <div className="bg-[#0A0A10] p-5 rounded-xl border border-violet-500/30 mt-4">
              <h3 className="text-sm font-bold text-white mb-4">
                Registrar Nuevo Abono
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-slate-400 font-semibold mb-1.5 block">
                    Monto a abonar
                  </label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
                    <input
                      type="number"
                      value={montoAbono}
                      onChange={(e) => setMontoAbono(e.target.value)}
                      placeholder="0.00"
                      className="w-full pl-9 pr-4 py-2.5 glass-input rounded-xl font-bold font-mono text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-slate-400 font-semibold mb-1.5 block">
                    Método de Pago
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {["Efectivo", "Tarjeta", "Transferencia"].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMetodoPago(m)}
                        className={`py-2.5 px-2 rounded-xl text-xs font-bold border transition-all truncate ${
                          metodoPago === m
                            ? metodoStyles[m]
                            : "bg-[#14141E] border-white/10 text-slate-400 hover:bg-white/[0.06] hover:text-white"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-3 mt-5">
                <button
                  type="button"
                  onClick={() => setModoAbono(false)}
                  className="px-4 py-2 rounded-xl bg-[#14141E] hover:bg-white/[0.08] border border-white/12 text-slate-200 text-sm font-semibold transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleAbonar}
                  disabled={procesando || !montoAbono}
                  className="px-5 py-2 bg-violet-600 hover:bg-violet-500 active:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed text-white border border-violet-400/30 text-sm font-bold rounded-xl flex items-center gap-2 transition-colors"
                >
                  <Save className="w-4 h-4" />
                  Guardar Abono
                </button>
              </div>
            </div>
          )}

          {/* Liquidar Section */}
          {apartado.estado === "activo" && apartado.monto_pendiente <= 0.01 && (
            <div className="bg-[#0A0A10] p-6 rounded-xl border border-emerald-500/30 text-center">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center mx-auto mb-3">
                <CheckCircle className="w-6 h-6 text-emerald-400" />
              </div>
              <h3 className="text-lg font-bold text-white mb-1.5">
                Apartado Pagado
              </h3>
              <p className="text-slate-400 text-sm mb-5 max-w-md mx-auto">
                El apartado ha sido cubierto en su totalidad. Liquídalo para
                generar el ticket final y descontar el stock.
              </p>
              <button
                onClick={handleLiquidar}
                disabled={procesando}
                className="px-8 py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white border border-emerald-400/30 font-bold rounded-xl transition-colors"
              >
                LIQUIDAR APARTADO
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
