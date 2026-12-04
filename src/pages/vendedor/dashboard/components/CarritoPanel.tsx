import { ShoppingCart, Trash2 } from "lucide-react";
import { CarritoItem, MetodoPago } from "../types";
import { CarritoItemRow } from "./CarritoItemRow";
import { PagoZona } from "./PagoZona";

interface CarritoPanelProps {
  carrito: CarritoItem[];
  metodoPago: MetodoPago;
  dineroRecibido: string;
  total: number;
  procesando: boolean;
  onVaciarCarrito: () => void;
  onEliminarItem: (id: number) => void;
  onActualizarCantidad: (id: number, delta: number) => void;
  onEstablecerCantidad: (id: number, cantidad: number) => void;
  onEditarPrecio: (id: number, precioActual: number) => void;
  onMetodoPagoChange: (metodo: MetodoPago) => void;
  onDineroRecibidoChange: (value: string) => void;
  onProcesarVenta: () => void;
}

export function CarritoPanel({
  carrito,
  metodoPago,
  dineroRecibido,
  total,
  procesando,
  onVaciarCarrito,
  onEliminarItem,
  onActualizarCantidad,
  onEstablecerCantidad,
  onEditarPrecio,
  onMetodoPagoChange,
  onDineroRecibidoChange,
  onProcesarVenta,
}: CarritoPanelProps) {
  return (
    <div className="flex-1 min-h-[420px] lg:min-h-0 lg:h-full flex flex-col relative z-10 min-w-0">
      <div className="bg-[#0E0E15] rounded-2xl flex-1 flex flex-col min-h-0 overflow-hidden border border-white/[0.08] relative">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-white/[0.08] bg-[#0A0A10] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-violet-500/12 flex items-center justify-center text-violet-300 border border-violet-500/25 shrink-0">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <div className="flex items-center gap-2.5 min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white tracking-tight truncate">
                Carrito de Venta
              </h2>
              <span className="text-[11px] text-violet-200 font-bold bg-violet-500/15 px-2.5 py-0.5 rounded-full border border-violet-500/30 tabular-nums shrink-0">
                {carrito.length} {carrito.length === 1 ? "artículo" : "artículos"}
              </span>
            </div>
          </div>

          {carrito.length > 0 && (
            <button
              type="button"
              onClick={onVaciarCarrito}
              className="text-rose-400 hover:text-rose-300 text-xs font-bold flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 transition-colors border border-rose-500/25 shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Vaciar</span>
            </button>
          )}
        </div>

        {/* Lista de Items */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3.5 sm:p-4 space-y-2.5 relative">
          {carrito.length === 0 ? (
            <div className="h-full min-h-[180px] flex flex-col items-center justify-center text-center p-6">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-violet-500/12 border border-violet-500/25 flex items-center justify-center mb-4">
                <ShoppingCart
                  className="w-8 h-8 sm:w-10 sm:h-10 text-violet-300"
                  strokeWidth={1.5}
                />
              </div>
              <p className="text-base sm:text-lg font-bold text-white">
                El carrito está vacío
              </p>
              <p className="text-xs sm:text-sm mt-1 text-slate-400">
                Selecciona o escanea productos para agregar a la cuenta
              </p>
            </div>
          ) : (
            carrito.map((item) => (
              <CarritoItemRow
                key={item.id}
                item={item}
                onEliminar={onEliminarItem}
                onActualizarCantidad={onActualizarCantidad}
                onEstablecerCantidad={onEstablecerCantidad}
                onEditarPrecio={onEditarPrecio}
              />
            ))
          )}
        </div>

        {/* Zona de Pago */}
        <div className="shrink-0">
          <PagoZona
            metodoPago={metodoPago}
            dineroRecibido={dineroRecibido}
            total={total}
            procesando={procesando}
            carritoVacio={carrito.length === 0}
            onMetodoPagoChange={onMetodoPagoChange}
            onDineroRecibidoChange={onDineroRecibidoChange}
            onProcesarVenta={onProcesarVenta}
          />
        </div>
      </div>
    </div>
  );
}
