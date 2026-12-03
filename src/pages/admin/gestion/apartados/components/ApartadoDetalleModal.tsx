import { useState, useEffect, useRef } from "react";
import {
  X,
  Save,
  DollarSign,
  CheckCircle,
  Package,
  Loader2,
} from "lucide-react";
import {
  api,
  ApartadoConProductos,
  ApartadoProducto,
} from "../../../../../api/tauri";
import { Modal } from "../../../../../components/ui/Modal";
import { notify } from "../../../../../utils/sileo";
import { StyledSwal } from "../../../../../utils/swal";
import { formatFechaHoraCorta } from "../../../../../utils/dateFormat";

interface ApartadoDetalleModalProps {
  apartadoId: number;
  onClose: () => void;
  onApartadoActualizado: () => void;
}

const METODO_STYLES: Record<string, string> = {
  Efectivo: "bg-emerald-500/15 border-emerald-500/40 text-emerald-300",
  Tarjeta: "bg-sky-500/15 border-sky-500/40 text-sky-300",
  Transferencia: "bg-violet-500/15 border-violet-500/40 text-violet-300",
};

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

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setModoAbono(false);
    setMontoAbono("");

    api.obtenerApartado(apartadoId).then((res) => {
      if (!mounted) return;
      if (res.success && res.data) {
        setData(res.data);
      } else {
        notify.error({
          title: "Error",
          description: "No se pudo cargar el apartado.",
        });
        onCloseRef.current();
      }
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [apartadoId]);

  const handleAbonar = async () => {
    if (procesando || !data) return;
    const monto = parseFloat(montoAbono);
    if (isNaN(monto) || monto <= 0) {
      notify.warning({
        title: "Inválido",
        description: "Ingresa un monto válido.",
      });
      return;
    }
    if (monto > data.apartado.monto_pendiente + 0.005) {
      notify.warning({
        title: "Monto excedido",
        description: "El abono supera el monto pendiente.",
      });
      return;
    }

    setProcesando(true);
    try {
      const res = await api.abonarApartado({
        apartado_id: apartadoId,
        monto: Math.min(monto, data.apartado.monto_pendiente),
        metodo_pago: metodoPago,
      });

      if (res.success) {
        notify.success({ title: "Abono exitoso", description: res.message });
        onApartadoActualizado();
        onClose();
      } else {
        notify.error({ title: "Error", description: res.message });
      }
    } catch {
      notify.error({ title: "Error", description: "Fallo de conexión." });
    } finally {
      setProcesando(false);
    }
  };

  const handleCancelar = () => {
    if (procesando) return;
    notify.warning({
      title: "¿Estás seguro?",
      description:
        "Esta acción cancelará el apartado permanentemente y devolverá los productos al stock.",
      button: {
        title: "Sí, cancelar",
        onClick: async () => {
          setProcesando(true);
          try {
            const res = await api.cancelarApartado(apartadoId);
            if (res.success) {
              notify.success({
                title: "Cancelado",
                description: "Apartado cancelado con éxito.",
              });
              onApartadoActualizado();
              onClose();
            } else {
              notify.error({ title: "Error", description: res.message });
            }
          } catch {
            notify.error({ title: "Error", description: "Fallo de conexión." });
          } finally {
            setProcesando(false);
          }
        },
      },
    });
  };

  const handleLiquidar = async () => {
    if (procesando) return;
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
      notify.error({ title: "Error", description: "Error de conexión." });
    } finally {
      setProcesando(false);
    }
  };

  const apartado = data?.apartado;
  const productos = data?.productos ?? [];
  const abonos = data?.abonos ?? [];

  const footer =
    !loading && apartado && apartado.estado === "activo" && !modoAbono ? (
      <>
        <button
          type="button"
          onClick={handleCancelar}
          disabled={procesando}
          className="px-4 py-2 bg-rose-500/12 hover:bg-rose-500/20 disabled:opacity-50 text-rose-400 font-bold rounded-xl border border-rose-500/30 flex items-center gap-2 transition-colors text-sm"
        >
          <X className="w-4 h-4" />
          Cancelar Apartado
        </button>
        {apartado.monto_pendiente > 0.01 && (
          <button
            type="button"
            onClick={() => setModoAbono(true)}
            disabled={procesando}
            className="px-5 py-2 bg-violet-600 hover:bg-violet-500 active:bg-violet-700 disabled:opacity-50 text-white border border-violet-400/30 font-bold rounded-xl flex items-center gap-2 transition-colors text-sm"
          >
            <DollarSign className="w-4 h-4" />
            Registrar Abono
          </button>
        )}
      </>
    ) : undefined;

  return (
    <Modal
      open={true}
      onClose={onClose}
      size="3xl"
      title={apartado ? `Apartado #${apartado.id}` : `Apartado #${apartadoId}`}
      subtitle={
        apartado
          ? `Cliente: ${apartado.cliente_nombre}`
          : "Cargando detalle del apartado..."
      }
      icon={
        <div className="w-10 h-10 rounded-xl bg-violet-500/12 border border-violet-500/25 flex items-center justify-center">
          <Package className="w-5 h-5 text-violet-300" />
        </div>
      }
      bodyClassName="p-5 sm:p-6 space-y-6"
      footer={footer}
    >
      {loading || !apartado ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <Loader2 className="w-8 h-8 text-violet-400 animate-spin" />
          <p className="text-sm text-slate-400">Cargando apartado...</p>
        </div>
      ) : (
        <>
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
              <p className="text-xl font-bold text-white mt-1 font-mono tabular-nums">
                ${apartado.total.toFixed(2)}
              </p>
            </div>
            <div className="bg-[#0A0A10] p-4 rounded-xl border border-white/[0.08]">
              <p className="text-xs text-slate-400 font-medium">
                Monto Pendiente
              </p>
              <p
                className={`text-xl font-black mt-1 font-mono tabular-nums ${
                  apartado.monto_pendiente <= 0.01
                    ? "text-emerald-400"
                    : "text-rose-400"
                }`}
              >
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
                    <th className="px-4 py-3 text-right font-semibold">
                      Precio
                    </th>
                    <th className="px-4 py-3 text-right font-semibold">
                      Subtotal
                    </th>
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
                      <td className="px-4 py-3 text-right text-white font-mono tabular-nums">
                        {prod.cantidad}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-300 font-mono tabular-nums">
                        ${prod.precio_unitario.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-right text-white font-bold font-mono tabular-nums">
                        ${prod.subtotal.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Historial de Abonos Table */}
          {abonos.length > 0 && (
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
                      <th className="px-4 py-3 text-right font-semibold">
                        Monto
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {abonos.map((abono) => (
                      <tr
                        key={abono.id}
                        className="hover:bg-white/[0.03] transition-colors"
                      >
                        <td className="px-4 py-3 text-slate-300 text-xs tabular-nums">
                          {formatFechaHoraCorta(abono.fecha)}
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2.5 py-1 bg-[#14141E] text-slate-200 rounded-md text-xs border border-white/10 font-semibold uppercase">
                            {abono.metodo_pago}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-400 text-xs">
                          {abono.notas || "—"}
                        </td>
                        <td className="px-4 py-3 text-right text-emerald-400 font-bold font-mono tabular-nums">
                          ${abono.monto.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Panel inline de nuevo abono */}
          {modoAbono && (
            <div className="bg-[#0A0A10] p-5 rounded-xl border border-violet-500/30">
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
                      step="0.01"
                      min="0"
                      max={apartado.monto_pendiente}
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
                        className={`py-2.5 px-2 rounded-xl text-xs font-bold border transition-colors truncate ${
                          metodoPago === m
                            ? METODO_STYLES[m]
                            : "bg-[#14141E] border-white/10 text-slate-400 hover:bg-white/[0.06] hover:text-white"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-2.5 mt-5">
                <button
                  type="button"
                  onClick={() => setModoAbono(false)}
                  disabled={procesando}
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
                  {procesando ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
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
                type="button"
                onClick={handleLiquidar}
                disabled={procesando}
                className="px-8 py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white border border-emerald-400/30 font-bold rounded-xl transition-colors"
              >
                {procesando ? "Procesando..." : "LIQUIDAR APARTADO"}
              </button>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
