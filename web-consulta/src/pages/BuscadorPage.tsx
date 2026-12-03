import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Loader2,
  LogOut,
  PackageSearch,
  ScanBarcode,
  Search,
  SearchX,
  UserCheck,
  X,
} from "lucide-react";
import { buscarCatalogo, clearSession, UnauthorizedError } from "../api";
import BarcodeScanner from "../components/BarcodeScanner";
import ProductoCard from "../components/ProductoCard";
import type { CatalogoProducto, SessionData } from "../types";

interface BuscadorPageProps {
  session: SessionData;
  onLogout: (notice?: string) => void;
}

export default function BuscadorPage({ session, onLogout }: BuscadorPageProps) {
  const [query, setQuery] = useState("");
  const [resultados, setResultados] = useState<CatalogoProducto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const trimmedQuery = query.trim();

  // Búsqueda automática con debounce de 420 ms y mínimo 2 caracteres (depende de trimmedQuery para no re-consultar por espacios)
  useEffect(() => {
    if (trimmedQuery.length < 2) {
      setResultados([]);
      setError(null);
      setHasSearched(false);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const items = await buscarCatalogo(trimmedQuery, session.token, controller.signal);
        setResultados(items);
        setHasSearched(true);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        if (err instanceof UnauthorizedError) {
          onLogout(err.message);
          return;
        }
        setError(err instanceof Error ? err.message : "No se pudo consultar el catálogo");
      } finally {
        setLoading(false);
      }
    }, 420);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmedQuery, session.token, onLogout]);

  const handleScan = useCallback((code: string) => {
    setScannerOpen(false);
    setQuery(code);
  }, []);

  // Atajo de teclado en PC: "/" enfoca el buscador, "Escape" limpia si está enfocado
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (scannerOpen) return;
      if (e.key === "/" && document.activeElement !== inputRef.current) {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === "Escape" && document.activeElement === inputRef.current && query) {
        setQuery("");
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [scannerOpen, query]);

  function handleLogoutClick() {
    clearSession();
    onLogout();
  }

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#06060A]">
      {/* Barra superior fija: 2 filas en móvil/tablet, 1 sola fila compacta en PC (lg:) */}
      <header className="sticky top-0 z-30 bg-[#0A0A10]/95 backdrop-blur-md border-b border-white/[0.08] px-3.5 sm:px-6 lg:px-8 py-3">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 lg:gap-6">
          {/* Identidad + usuario (y botón salir en móvil/tablet) */}
          <div className="flex items-center justify-between gap-3 lg:shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-full bg-white p-0.5 border border-violet-500/45 flex items-center justify-center overflow-hidden shrink-0 shadow-[0_0_16px_-4px_rgba(139,92,246,0.45)]">
                <img
                  src="/logo-torrefuerte.png"
                  alt="Torre Fuerte"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-black text-white leading-tight truncate">
                  Torre Fuerte · Catálogo
                </h1>
                <p className="inline-flex items-center gap-1 text-[11px] text-slate-400 truncate max-w-full">
                  <UserCheck size={11} className="text-violet-400 shrink-0" />
                  <span className="truncate">
                    {session.vendedor.nombre || session.vendedor.usuario}
                  </span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogoutClick}
              className="lg:hidden inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] active:scale-95 border border-white/10 text-xs font-semibold text-slate-300 shrink-0 transition-all"
              aria-label="Cerrar sesión"
            >
              <LogOut size={14} />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>

          {/* Input de búsqueda + botón de escáner */}
          <div className="flex items-center gap-2 lg:flex-1 lg:max-w-2xl">
            <div className="relative flex-1 min-w-0">
              {loading ? (
                <Loader2
                  size={18}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-violet-400 animate-spin pointer-events-none"
                />
              ) : (
                <Search
                  size={18}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
                />
              )}
              <input
                ref={inputRef}
                type="text"
                inputMode="search"
                enterKeyHint="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar nombre, marca o código..."
                autoComplete="off"
                autoCorrect="off"
                className="w-full min-h-[46px] pl-10 pr-10 py-2.5 rounded-xl bg-[#0E0E15] border border-white/12 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 focus:outline-none text-base sm:text-sm text-white placeholder:text-slate-500 transition-colors"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    inputRef.current?.focus();
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                  aria-label="Limpiar búsqueda"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="min-h-[46px] px-3.5 sm:px-4 rounded-xl bg-violet-600 hover:bg-violet-500 active:scale-95 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 shrink-0 transition-all shadow-lg shadow-violet-600/20"
              aria-label="Escanear código de barras"
              title="Escanear código de barras"
            >
              <ScanBarcode size={20} />
              <span className="hidden sm:inline">Escanear</span>
            </button>
          </div>

          {/* Botón salir en PC */}
          <button
            type="button"
            onClick={handleLogoutClick}
            className="hidden lg:inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] active:scale-95 border border-white/10 text-xs font-semibold text-slate-200 shrink-0 transition-all"
            aria-label="Cerrar sesión"
          >
            <LogOut size={14} />
            <span>Salir</span>
          </button>
        </div>
      </header>

      {/* Contenido de resultados */}
      <main className="flex-1 px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 max-w-7xl w-full mx-auto flex flex-col gap-3.5">
        {loading && resultados.length === 0 && (
          <div className="flex items-center justify-center gap-2.5 py-14 text-sm text-slate-400">
            <Loader2 size={18} className="animate-spin text-violet-400" />
            <span>Buscando productos...</span>
          </div>
        )}

        {error && !loading && (
          <div className="rounded-2xl bg-rose-500/12 border border-rose-500/30 p-4 text-xs sm:text-sm text-rose-300 flex items-start gap-2.5 max-w-2xl mx-auto w-full">
            <AlertCircle size={18} className="shrink-0 mt-0.5 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {!loading && !error && !hasSearched && (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-12 sm:py-20 gap-4 text-slate-500">
            <div className="w-16 h-16 rounded-2xl bg-violet-500/12 border border-violet-500/25 flex items-center justify-center">
              <PackageSearch size={32} className="text-violet-400" />
            </div>
            <div className="space-y-1.5 max-w-sm">
              <p className="text-sm sm:text-base font-bold text-white">
                Escribe un nombre, marca o escanea un código
              </p>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                Consulta precios públicos, mayoreo y existencias actualizadas al instante.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="mt-1 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-violet-600 border border-white/10 hover:border-violet-500 text-slate-200 hover:text-white text-xs font-semibold active:scale-95 transition-all"
            >
              <ScanBarcode size={16} />
              <span>Abrir escáner de cámara</span>
            </button>
          </div>
        )}

        {!loading && !error && hasSearched && resultados.length === 0 && (
          <div className="glass-card rounded-2xl p-6 sm:p-8 text-center flex flex-col items-center gap-2.5 max-w-md mx-auto w-full my-8">
            <SearchX size={30} className="text-slate-500" />
            <p className="text-sm text-slate-300">
              No se encontraron productos para{" "}
              <span className="text-white font-semibold">&ldquo;{query.trim()}&rdquo;</span>.
            </p>
            <p className="text-xs text-slate-500">
              Prueba con otra palabra clave, marca o escanea el código de barras.
            </p>
          </div>
        )}

        {resultados.length > 0 && (
          <>
            <div className="flex items-center justify-between px-1">
              <p className="text-xs text-slate-400">
                Mostrando{" "}
                <span className="text-white font-semibold tabular-nums">
                  {resultados.length}
                </span>{" "}
                {resultados.length === 1 ? "resultado" : "resultados"}
              </p>
              {loading && (
                <span className="inline-flex items-center gap-1.5 text-[11px] text-violet-300">
                  <Loader2 size={12} className="animate-spin" />
                  Actualizando...
                </span>
              )}
            </div>
            <div
              className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 pb-8 transition-opacity duration-150 ${
                loading ? "opacity-60" : "opacity-100"
              }`}
            >
              {resultados.map((producto) => (
                <ProductoCard key={producto.sync_uuid} producto={producto} />
              ))}
            </div>
          </>
        )}
      </main>

      {scannerOpen && (
        <BarcodeScanner onScan={handleScan} onClose={() => setScannerOpen(false)} />
      )}
    </div>
  );
}
