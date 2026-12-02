import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, LogOut, PackageSearch, ScanBarcode, Search, X } from "lucide-react";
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

  // Búsqueda automática con debounce de 300 ms
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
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
        const items = await buscarCatalogo(trimmed, session.token, controller.signal);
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
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, session.token, onLogout]);

  const handleScan = useCallback((code: string) => {
    setScannerOpen(false);
    setQuery(code);
  }, []);

  function handleLogoutClick() {
    clearSession();
    onLogout();
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#06060A]">
      {/* Barra superior fija */}
      <header className="sticky top-0 z-30 bg-[#0D0D13]/95 backdrop-blur-md border-b border-white/[0.08] px-4 py-3">
        <div className="max-w-xl mx-auto flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h1 className="text-base font-black text-white leading-tight truncate">
                Torre Fuerte · Catálogo
              </h1>
              <p className="text-[11px] text-slate-400 truncate">
                Vendedor: {session.vendedor.nombre || session.vendedor.usuario}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogoutClick}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-slate-300 shrink-0"
            >
              <LogOut size={14} />
              Salir
            </button>
          </div>

          {/* Input de búsqueda + botón de escáner */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                size={18}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar nombre, marca o código..."
                autoComplete="off"
                className="w-full pl-10 pr-9 py-3 rounded-xl bg-[#0A0A10] border border-white/12 focus:border-violet-500 focus:outline-none text-sm text-white placeholder:text-slate-500"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    inputRef.current?.focus();
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-white"
                  aria-label="Limpiar búsqueda"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="px-3.5 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 active:scale-95 text-white font-semibold flex items-center justify-center gap-1.5 shrink-0 transition-all"
              aria-label="Escanear código de barras"
              title="Escanear código de barras"
            >
              <ScanBarcode size={20} />
            </button>
          </div>
        </div>
      </header>

      {/* Contenido de resultados */}
      <main className="flex-1 px-4 py-4 max-w-xl w-full mx-auto flex flex-col gap-3">
        {loading && (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-400">
            <Loader2 size={18} className="animate-spin text-violet-400" />
            Buscando productos...
          </div>
        )}

        {error && !loading && (
          <div className="rounded-2xl bg-rose-500/12 border border-rose-500/30 p-4 text-xs text-rose-300">
            {error}
          </div>
        )}

        {!loading && !error && !hasSearched && (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-16 gap-3 text-slate-500">
            <PackageSearch size={42} className="text-violet-500/40" />
            <p className="text-sm font-medium text-slate-300">
              Escribe un nombre, marca o escanea un código
            </p>
            <p className="text-xs text-slate-500 max-w-xs">
              Consulta precios públicos, mayoreo y stock actualizado directamente desde tu celular.
            </p>
          </div>
        )}

        {!loading && !error && hasSearched && resultados.length === 0 && (
          <div className="glass-card rounded-2xl p-6 text-center text-sm text-slate-400">
            No se encontraron productos para{" "}
            <span className="text-white font-semibold">&ldquo;{query.trim()}&rdquo;</span>.
          </div>
        )}

        {!loading && resultados.length > 0 && (
          <>
            <p className="text-xs text-slate-400 px-1">
              Mostrando <span className="text-slate-200 font-semibold">{resultados.length}</span>{" "}
              {resultados.length === 1 ? "resultado" : "resultados"}
            </p>
            <div className="flex flex-col gap-3 pb-6">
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

