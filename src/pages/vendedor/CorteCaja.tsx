import { useState } from "react";
import {
  AlertTriangle,
  Printer,
  Calendar,
  AlertCircle,
  CreditCard,
  Banknote,
  ArrowRightLeft,
  Wifi,
  ArrowLeft,
  Receipt,
} from "lucide-react";
import { StyledSwal as Swal } from "../../utils/swal";
import { api, CorteCaja as CorteCajaType } from "../../api/tauri";
import { formatFechaHoraCorta } from "../../utils/dateFormat";
import DatePicker from "../../components/ui/DatePicker";

function todayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function fechaLegible(iso: string): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function CorteCaja() {
  const [corte, setCorte] = useState<CorteCajaType | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingTest, setLoadingTest] = useState(false);
  const [error, setError] = useState("");
  const [fechaSeleccionada, setFechaSeleccionada] =
    useState<string>(todayStr());

  const esHoy = fechaSeleccionada === todayStr();

  const generarCorte = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.obtenerCorteCaja(fechaSeleccionada);
      if (res.success && res.data) {
        setCorte(res.data);

        if (esHoy) {
          api.crearRespaldo("corte").catch((err) => {
            console.error("Error al generar backup en corte de caja:", err);
          });
        }

        try {
          const printRes = await api.imprimirCorte(res.data);
          if (printRes.success) {
            Swal.fire({
              icon: "success",
              title: "Corte generado e impreso",
              text: "El corte de caja se calculó y se envió a la impresora correctamente.",
              timer: 2200,
              showConfirmButton: false,
            });
          } else {
            Swal.fire({
              icon: "warning",
              title: "Corte en pantalla (Sin imprimir)",
              text: `No se pudo imprimir automáticamente: ${printRes.message}`,
              confirmButtonColor: "#d97706",
            });
          }
        } catch (e) {
          console.error("Error al auto-imprimir corte:", e);
        }
      } else {
        setError(res.message || "Error al generar el corte");
      }
    } catch {
      setError("Error de comunicación");
    } finally {
      setLoading(false);
    }
  };

  const imprimirCorte = async () => {
    if (!corte) return;
    try {
      const res = await api.imprimirCorte(corte);
      if (res.success) {
        await Swal.fire({
          icon: "success",
          title: "Reimpresión exitosa",
          text: "El corte de caja se envió nuevamente a la impresora.",
          timer: 2000,
          showConfirmButton: false,
        });
      } else {
        await Swal.fire({
          icon: "error",
          title: "Error al reimprimir",
          text: res.message,
          confirmButtonColor: "#e11d48",
        });
      }
    } catch (e) {
      console.error(e);
      await Swal.fire({
        icon: "error",
        title: "Error de conexión",
        text: "No se pudo conectar con la impresora.",
        confirmButtonColor: "#e11d48",
      });
    }
  };

  const testImpresora = async () => {
    setLoadingTest(true);
    try {
      const res = await api.imprimirTest();
      if (res.success) {
        await Swal.fire({
          icon: "success",
          title: "Impresora OK",
          text: "Página de prueba enviada correctamente.",
          timer: 2000,
          showConfirmButton: false,
        });
      } else {
        await Swal.fire({
          icon: "error",
          title: "Error al imprimir",
          text: res.message,
          confirmButtonColor: "#e11d48",
        });
      }
    } catch (e) {
      console.error(e);
      await Swal.fire({
        icon: "error",
        title: "Error de conexión",
        text: "No se pudo conectar con la impresora.",
        confirmButtonColor: "#e11d48",
      });
    } finally {
      setLoadingTest(false);
    }
  };

  return (
    <div className="h-full w-full flex flex-col items-center justify-start lg:justify-center p-1 sm:p-3 xl:p-5 overflow-y-auto custom-scrollbar">
      {!corte ? (
        <div className="w-full max-w-6xl bg-[#0E0E15] rounded-2xl border border-white/[0.08] overflow-hidden my-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2">
            <div className="bg-[#0A0A10] p-6 sm:p-8 xl:p-10 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-white/[0.08]">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-violet-300 bg-violet-500/15 border border-violet-500/30 px-3 py-1 rounded-full mb-4">
                  Cierre de Turno
                </span>

                <h1 className="text-2xl sm:text-3xl xl:text-4xl font-black text-white tracking-tight mb-3">
                  Resumen de ventas del día
                </h1>

                <p className="text-slate-400 text-sm sm:text-base leading-relaxed mb-6">
                  Recopila todas las ventas registradas del período
                  seleccionado, desglosando ingresos en efectivo, tarjeta y
                  transferencias electrónicas.
                </p>

                <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-start gap-3 text-amber-200 text-xs sm:text-sm">
                  <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-amber-300 block mb-0.5">
                      Antes de generar el corte:
                    </span>
                    Verifica que todas las ventas en mostrador hayan sido
                    debidamente cobradas y finalizadas.
                  </div>
                </div>
              </div>

              <div className="mt-8 pt-6 border-t border-white/[0.08]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold text-white">
                      Diagnóstico de Hardware
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Verificar conexión con impresora térmica
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={testImpresora}
                    disabled={loadingTest || loading}
                    className="w-full sm:w-auto px-4 py-2.5 flex items-center justify-center gap-2 bg-[#14141E] hover:bg-white/[0.08] border border-white/12 hover:border-sky-500/40 rounded-xl text-slate-200 hover:text-sky-300 font-semibold text-xs sm:text-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                  >
                    <Wifi className="w-4 h-4 text-sky-400" />
                    {loadingTest ? "Enviando prueba..." : "Probar impresora"}
                  </button>
                </div>
              </div>
            </div>

            <div className="p-6 sm:p-8 xl:p-10 bg-[#0E0E15] flex flex-col justify-center space-y-6">
              <div className="glass-card p-5 sm:p-6 rounded-2xl">
                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-violet-400" />
                  Seleccionar Día de Auditoría
                </label>

                <DatePicker
                  value={fechaSeleccionada}
                  onChange={(d) => {
                    setFechaSeleccionada(d);
                    setError("");
                  }}
                  maxDate={todayStr()}
                  placeholder="Seleccionar fecha"
                />

                <div className="mt-4 pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-400 font-medium">
                    Estado del período:
                  </span>
                  {esHoy ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 font-semibold border border-emerald-500/30">
                      Día actual en curso
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 font-semibold border border-amber-500/30">
                      Histórico · {fechaLegible(fechaSeleccionada)}
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={generarCorte}
                  disabled={loading || !fechaSeleccionada}
                  className="w-full py-4 bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white rounded-xl font-bold text-base sm:text-lg flex items-center justify-center gap-3 transition-colors border border-violet-400/30 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    "Calculando e imprimiendo..."
                  ) : (
                    <>
                      <Printer className="w-5 h-5" />
                      GENERAR CORTE
                    </>
                  )}
                </button>

                {error && (
                  <div className="p-3.5 bg-rose-500/12 text-rose-300 border border-rose-500/30 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                    <span>{error}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="w-full lg:h-full max-w-7xl bg-[#0E0E15] rounded-2xl border border-white/[0.08] lg:overflow-hidden flex flex-col lg:flex-row relative">
          {/* Panel Izquierdo: Resumen y Acciones */}
          <div className="w-full lg:w-[320px] xl:w-[360px] p-6 sm:p-7 bg-[#0A0A10] border-b lg:border-b-0 lg:border-r border-white/[0.08] flex flex-col justify-between shrink-0">
            <div>
              {!esHoy && (
                <div className="mb-4 inline-flex items-center gap-1.5 bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold px-3 py-1 rounded-full">
                  <Calendar className="w-3.5 h-3.5" />
                  Histórico · {fechaLegible(fechaSeleccionada)}
                </div>
              )}

              <p className="text-xs text-emerald-400 uppercase font-bold tracking-widest mb-1.5">
                Total Recaudado
              </p>
              <h2 className="text-4xl sm:text-5xl font-black text-white tracking-tight tabular-nums mb-6">
                $
                {corte.total_venta.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </h2>

              <div className="space-y-3">
                <div className="flex items-center gap-3 text-xs sm:text-sm text-slate-300 font-mono bg-[#12121B] px-4 py-3 rounded-xl border border-white/[0.07]">
                  <Calendar className="w-4 h-4 text-violet-400 shrink-0" />
                  <span className="font-semibold truncate">
                    {formatFechaHoraCorta(corte.fecha)}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs sm:text-sm text-slate-300 bg-[#12121B] px-4 py-3 rounded-xl border border-white/[0.07]">
                  <Receipt className="w-4 h-4 text-sky-400 shrink-0" />
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-white font-bold">
                      {corte.total_tickets} Tickets
                    </span>
                    <span className="text-slate-400 text-xs font-mono">
                      (#{corte.ticket_inicial} – #{corte.ticket_final})
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-white/[0.08] space-y-2.5">
              <button
                type="button"
                onClick={imprimirCorte}
                className="w-full py-3 px-5 flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 text-white rounded-xl font-bold transition-colors text-sm border border-violet-400/30"
              >
                <Printer className="w-4 h-4" />
                Reimprimir Corte
              </button>
              <button
                type="button"
                onClick={() => setCorte(null)}
                className="w-full py-3 px-5 flex items-center justify-center gap-2 border border-white/12 rounded-xl font-semibold text-slate-300 hover:bg-white/[0.06] hover:text-white transition-colors text-sm bg-[#12121B]"
              >
                <ArrowLeft className="w-4 h-4 text-slate-400" />
                Cambiar Fecha
              </button>
            </div>
          </div>

          {/* Panel Derecho: Desgloses */}
          <div className="flex-1 p-5 sm:p-7 xl:p-8 bg-[#0E0E15] flex flex-col gap-6 lg:overflow-y-auto custom-scrollbar min-w-0">
            {/* Tipo de Producto */}
            <div>
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
                Desglose Fiscal de Productos
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="glass-card rounded-2xl p-5 xl:p-6 flex flex-col justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="p-3 bg-violet-500/15 border border-violet-500/30 rounded-xl text-violet-300 shrink-0">
                      <Receipt className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-white font-bold text-base sm:text-lg block">
                        Facturables
                      </span>
                      <span className="text-xs text-slate-400 block">
                        Artículos con IVA / factura
                      </span>
                    </div>
                  </div>
                  <span className="font-black text-3xl xl:text-4xl font-mono tabular-nums tracking-tight text-violet-300">
                    $
                    {corte.total_facturable.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>

                <div className="glass-card rounded-2xl p-5 xl:p-6 flex flex-col justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="p-3 bg-white/[0.07] border border-white/15 rounded-xl text-white shrink-0">
                      <Banknote className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-white font-bold text-base sm:text-lg block">
                        No Facturables
                      </span>
                      <span className="text-xs text-slate-400 block">
                        Venta general de mostrador
                      </span>
                    </div>
                  </div>
                  <span className="font-black text-3xl xl:text-4xl font-mono tabular-nums tracking-tight text-white">
                    $
                    {corte.total_no_facturable.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>
              </div>
            </div>

            {/* Método de Pago */}
            <div>
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
                Desglose por Método de Pago
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="glass-card rounded-2xl p-5 xl:p-6 flex flex-col justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-emerald-500/15 border border-emerald-500/30 rounded-xl text-emerald-400 shrink-0">
                      <Banknote className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-white font-bold text-base block">
                        Efectivo
                      </span>
                      <span className="text-xs text-slate-400 block">
                        Billetes y monedas
                      </span>
                    </div>
                  </div>
                  <span className="font-black text-2xl xl:text-3xl font-mono tabular-nums tracking-tight text-emerald-400">
                    $
                    {corte.total_efectivo.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>

                <div className="glass-card rounded-2xl p-5 xl:p-6 flex flex-col justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-sky-500/15 border border-sky-500/30 rounded-xl text-sky-400 shrink-0">
                      <CreditCard className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-white font-bold text-base block">
                        Tarjeta
                      </span>
                      <span className="text-xs text-slate-400 block">
                        Débito / Crédito
                      </span>
                    </div>
                  </div>
                  <span className="font-black text-2xl xl:text-3xl font-mono tabular-nums tracking-tight text-sky-400">
                    $
                    {corte.total_tarjeta.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>

                <div className="glass-card rounded-2xl p-5 xl:p-6 flex flex-col justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-violet-500/15 border border-violet-500/30 rounded-xl text-violet-300 shrink-0">
                      <ArrowRightLeft className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-white font-bold text-base block">
                        Transferencia
                      </span>
                      <span className="text-xs text-slate-400 block">
                        SPEI / Electrónico
                      </span>
                    </div>
                  </div>
                  <span className="font-black text-2xl xl:text-3xl font-mono tabular-nums tracking-tight text-violet-300">
                    $
                    {corte.total_transferencia.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
