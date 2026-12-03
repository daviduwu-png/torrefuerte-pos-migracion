export interface ProductoCardData {
  id: number;
  codigo_barras?: string;
  codigo_interno?: string;
  nombre: string;
  descripcion?: string;
  tipo_medida: string;
  stock: number;
  precio_compra: number;
  precio_venta: number;
  precio_mayoreo?: number;
  precio_distribuidor?: number;
  precio_compra_incluye_iva?: boolean;
}

interface ProductoCardProps {
  producto: ProductoCardData;
  variant?: "compact" | "detailed" | "search";
  showPriceType?: "venta" | "all";
  showPrecioCompra?: boolean;
  className?: string;
  precioCompraConIva?: boolean;
  size?: "sm" | "md";
}

export default function ProductoCard({
  producto,
  variant = "detailed",
  showPriceType = "all",
  showPrecioCompra = true,
  className = "",
  precioCompraConIva = false,
  size = "sm",
}: ProductoCardProps) {
  const tieneIva = producto.precio_compra_incluye_iva ?? precioCompraConIva;

  const stockBadgeClass =
    producto.stock <= 0
      ? "text-rose-400 border-rose-500/30 bg-rose-500/12"
      : producto.stock <= 5
        ? "text-amber-400 border-amber-500/30 bg-amber-500/12"
        : "text-emerald-400 border-emerald-500/30 bg-emerald-500/12";

  // ─── VARIANTE SEARCH ────────────────────────────────────────────────────────
  if (variant === "search") {
    return (
      <div
        className={`glass-card rounded-xl p-3 flex flex-col gap-2 text-left min-w-0 overflow-hidden relative ${className}`}
      >
        <h4 className="text-sm font-bold text-white leading-snug line-clamp-2 min-w-0 break-words">
          {producto.nombre}
        </h4>

        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
          {producto.codigo_interno && (
            <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-slate-200 shrink-0">
              {producto.codigo_interno}
            </span>
          )}
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/10 text-slate-300 shrink-0">
            ID: {producto.id}
          </span>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-violet-500/15 border border-violet-500/30 text-violet-300 uppercase shrink-0">
            {producto.tipo_medida}
          </span>
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-md border shrink-0 tabular-nums ${stockBadgeClass}`}
          >
            STOCK: {producto.stock}
          </span>
        </div>

        {showPriceType === "all" ? (
          <div className="flex flex-wrap gap-1.5 mt-1 min-w-0">
            <div className="flex items-center gap-1.5 bg-[#0A0A10] px-2 py-1 rounded-lg border border-white/[0.07] whitespace-nowrap shrink-0">
              <span
                className={
                  size === "md"
                    ? "text-xs text-slate-400 font-medium"
                    : "text-[10px] text-slate-400 font-medium"
                }
              >
                Público:
              </span>
              <span
                className={
                  size === "md"
                    ? "text-sm font-bold text-emerald-400 tabular-nums"
                    : "text-xs font-bold text-emerald-400 tabular-nums"
                }
              >
                $
                {producto.precio_venta.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
            </div>

            {(producto.precio_mayoreo ?? 0) > 0 && (
              <div className="flex items-center gap-1.5 bg-[#0A0A10] px-2 py-1 rounded-lg border border-white/[0.07] whitespace-nowrap shrink-0">
                <span
                  className={
                    size === "md"
                      ? "text-xs text-slate-400 font-medium"
                      : "text-[10px] text-slate-400 font-medium"
                  }
                >
                  Mayoreo:
                </span>
                <span
                  className={
                    size === "md"
                      ? "text-sm font-bold text-sky-400 tabular-nums"
                      : "text-xs font-bold text-sky-400 tabular-nums"
                  }
                >
                  $
                  {producto.precio_mayoreo!.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>
            )}

            {(producto.precio_distribuidor ?? 0) > 0 && (
              <div className="flex items-center gap-1.5 bg-[#0A0A10] px-2 py-1 rounded-lg border border-white/[0.07] whitespace-nowrap shrink-0">
                <span
                  className={
                    size === "md"
                      ? "text-xs text-slate-400 font-medium"
                      : "text-[10px] text-slate-400 font-medium"
                  }
                >
                  Dist:
                </span>
                <span
                  className={
                    size === "md"
                      ? "text-sm font-bold text-violet-400 tabular-nums"
                      : "text-xs font-bold text-violet-400 tabular-nums"
                  }
                >
                  $
                  {producto.precio_distribuidor!.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>
            )}

            {showPrecioCompra && (
              <div className="flex items-center gap-1.5 bg-[#0A0A10] px-2 py-1 rounded-lg border border-white/[0.07] whitespace-nowrap shrink-0">
                <span
                  className={
                    size === "md"
                      ? "text-xs text-slate-400 font-medium"
                      : "text-[10px] text-slate-400 font-medium"
                  }
                >
                  Compra:
                </span>
                <span
                  className={
                    size === "md"
                      ? "text-sm font-bold text-amber-400 tabular-nums"
                      : "text-xs font-bold text-amber-400 tabular-nums"
                  }
                >
                  $
                  {producto.precio_compra.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
                {tieneIva && (
                  <span className="text-[8px] bg-amber-500/25 text-amber-300 px-1 py-0.5 rounded font-bold">
                    +IVA
                  </span>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="mt-0.5">
            <p className="text-sm font-black text-emerald-400 tabular-nums">
              $
              {producto.precio_venta.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </p>
          </div>
        )}
      </div>
    );
  }

  // ─── VARIANTE COMPACT ────────────────────────────────────────────────────────
  if (variant === "compact") {
    return (
      <div className={`glass-card rounded-xl p-4 transition-all ${className}`}>
        <div className="flex justify-between items-start gap-3 mb-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap mb-2">
              {producto.codigo_interno && (
                <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-slate-200">
                  {producto.codigo_interno}
                </span>
              )}

              <span className="text-xs font-mono font-bold text-slate-400">
                #{producto.id}
              </span>

              <span className="text-[10px] px-2 py-0.5 rounded-md bg-violet-500/15 border border-violet-500/30 text-violet-300 font-semibold uppercase">
                {producto.tipo_medida}
              </span>
            </div>

            <h4 className="text-sm font-bold text-white line-clamp-2">
              {producto.nombre}
            </h4>
            {producto.descripcion &&
              producto.descripcion !== producto.nombre && (
                <p className="text-xs text-slate-400 line-clamp-1 mt-1">
                  {producto.descripcion}
                </p>
              )}
          </div>

          <div
            className={`px-2.5 py-1 rounded-lg border text-xs font-bold tabular-nums shrink-0 ${stockBadgeClass}`}
          >
            {producto.stock}
          </div>
        </div>

        <div>
          <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">
            Precio Venta
          </p>
          <p className="text-xl font-black text-emerald-400 tabular-nums">
            $
            {producto.precio_venta.toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
        </div>
      </div>
    );
  }

  // ─── VARIANTE DETAILED (usada en VerificarPrecios) ──────────────────────────
  return (
    <div
      className={`glass-card rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 text-left min-w-0 overflow-hidden relative ${className}`}
    >
      <div className="flex justify-between items-start gap-3">
        <div className="flex-1 min-w-0">
          <h3 className="text-base sm:text-lg font-bold text-white mb-2 leading-snug break-words min-w-0">
            {producto.nombre}
          </h3>

          <div className="flex items-center gap-2 flex-wrap min-w-0 mb-1.5">
            {producto.codigo_interno && (
              <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/10 text-slate-200 shrink-0">
                {producto.codigo_interno}
              </span>
            )}
            <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-white/[0.05] border border-white/10 text-slate-300 shrink-0">
              ID: {producto.id}
            </span>
            <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-violet-500/15 border border-violet-500/30 text-violet-300 uppercase shrink-0">
              {producto.tipo_medida}
            </span>
            <span
              className={`text-xs font-bold px-2.5 py-1 rounded-lg border shrink-0 tabular-nums ${stockBadgeClass}`}
            >
              STOCK: {producto.stock}
            </span>
          </div>

          {producto.descripcion && producto.descripcion !== producto.nombre && (
            <p className="text-xs sm:text-sm text-slate-400 line-clamp-2 mt-1">
              {producto.descripcion}
            </p>
          )}
        </div>
      </div>

      {showPriceType === "all" ? (
        <div className="flex flex-wrap gap-2.5 mt-1 min-w-0">
          <div className="flex items-center gap-2 bg-[#0A0A10] px-3 py-2 rounded-xl border border-emerald-500/20 whitespace-nowrap">
            <span className="text-xs text-slate-400 font-medium">Público:</span>
            <span className="text-base sm:text-lg font-black text-emerald-400 tabular-nums">
              $
              {producto.precio_venta.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          </div>

          {(producto.precio_mayoreo ?? 0) > 0 && (
            <div className="flex items-center gap-2 bg-[#0A0A10] px-3 py-2 rounded-xl border border-sky-500/20 whitespace-nowrap">
              <span className="text-xs text-slate-400 font-medium">
                Mayoreo:
              </span>
              <span className="text-base sm:text-lg font-black text-sky-400 tabular-nums">
                $
                {producto.precio_mayoreo!.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
            </div>
          )}

          {(producto.precio_distribuidor ?? 0) > 0 && (
            <div className="flex items-center gap-2 bg-[#0A0A10] px-3 py-2 rounded-xl border border-violet-500/20 whitespace-nowrap">
              <span className="text-xs text-slate-400 font-medium">Dist:</span>
              <span className="text-base sm:text-lg font-black text-violet-400 tabular-nums">
                $
                {producto.precio_distribuidor!.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
            </div>
          )}

          {showPrecioCompra && (
            <div className="flex items-center gap-2 bg-[#0A0A10] px-3 py-2 rounded-xl border border-amber-500/20 whitespace-nowrap">
              <span className="text-xs text-slate-400 font-medium">Compra:</span>
              <span className="text-base sm:text-lg font-black text-amber-400 tabular-nums">
                $
                {producto.precio_compra.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
              {tieneIva && (
                <span className="text-[10px] bg-amber-500/25 text-amber-300 px-1.5 py-0.5 rounded font-bold">
                  +IVA
                </span>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-1">
          <p className="text-xs text-emerald-400 uppercase font-bold tracking-wider mb-0.5">
            Precio de Venta
          </p>
          <p className="text-2xl sm:text-3xl font-black text-emerald-400 tabular-nums">
            $
            {producto.precio_venta.toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
        </div>
      )}
    </div>
  );
}
