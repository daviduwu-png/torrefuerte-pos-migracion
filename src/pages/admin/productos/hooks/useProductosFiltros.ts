import { useState, useMemo, useDeferredValue, useEffect } from "react";
import { Producto } from "../types";

const ITEMS_PER_PAGE = 20;

const normalize = (str: string) =>
  str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

interface UseProductosFiltrosReturn {
  busqueda: string;
  setBusqueda: (v: string) => void;
  filtrosMarcas: string[];
  filtrosProveedores: string[];
  soloStockBajo: boolean;
  setSoloStockBajo: (v: boolean) => void;
  toggleStockBajo: () => void;
  busquedaMarca: string;
  setBusquedaMarca: (v: string) => void;
  busquedaProveedor: string;
  setBusquedaProveedor: (v: string) => void;
  toggleMarca: (marca: string) => void;
  toggleProveedor: (prov: string) => void;
  limpiarFiltros: () => void;
  hayFiltrosActivos: boolean;
  currentPage: number;
  setCurrentPage: (p: number) => void;
  goToPage: (p: number) => void;
  totalPages: number;
  filteredProductos: Producto[];
  currentProductos: Producto[];
}

export function useProductosFiltros(
  productos: Producto[],
  initialStockBajo = false,
): UseProductosFiltrosReturn {
  const [busqueda, setBusquedaRaw] = useState("");
  const deferredBusqueda = useDeferredValue(busqueda);
  const [filtrosMarcas, setFiltrosMarcas] = useState<string[]>([]);
  const [filtrosProveedores, setFiltrosProveedores] = useState<string[]>([]);
  const [soloStockBajo, setSoloStockBajoRaw] = useState(initialStockBajo);
  const [busquedaMarca, setBusquedaMarca] = useState("");
  const [busquedaProveedor, setBusquedaProveedor] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    if (initialStockBajo) {
      setSoloStockBajoRaw(true);
      setCurrentPage(1);
    }
  }, [initialStockBajo]);

  const setBusqueda = (v: string) => {
    setBusquedaRaw(v);
    setCurrentPage(1);
  };

  const setSoloStockBajo = (v: boolean) => {
    setSoloStockBajoRaw(v);
    setCurrentPage(1);
  };

  const toggleStockBajo = () => {
    setSoloStockBajoRaw((prev) => !prev);
    setCurrentPage(1);
  };

  const toggleMarca = (marca: string) => {
    setFiltrosMarcas((prev) =>
      prev.includes(marca) ? prev.filter((m) => m !== marca) : [...prev, marca],
    );
    setCurrentPage(1);
  };

  const toggleProveedor = (prov: string) => {
    setFiltrosProveedores((prev) =>
      prev.includes(prov) ? prev.filter((p) => p !== prov) : [...prev, prov],
    );
    setCurrentPage(1);
  };

  const limpiarFiltros = () => {
    setFiltrosMarcas([]);
    setFiltrosProveedores([]);
    setSoloStockBajoRaw(false);
    setBusquedaRaw("");
    setBusquedaMarca("");
    setBusquedaProveedor("");
    setCurrentPage(1);
  };

  const filteredProductos = useMemo(() => {
    const searchNormalized = normalize(deferredBusqueda.trim());

    const baseFilter = productos.filter((p) => {
      if (soloStockBajo && p.stock >= 10) return false;
      const matchesMarca =
        filtrosMarcas.length === 0 ||
        (p.marca && filtrosMarcas.includes(p.marca));
      const matchesProveedor =
        filtrosProveedores.length === 0 ||
        (p.proveedor && filtrosProveedores.includes(p.proveedor));
      return matchesMarca && matchesProveedor;
    });

    if (!searchNormalized) return baseFilter;

    const tokens = searchNormalized.split(/\s+/).filter(Boolean);

    return baseFilter
      .map((p) => {
        const barrasNorm = normalize(p.codigo_barras ?? "");
        const internoNorm = normalize(p.codigo_interno ?? "");
        const nombreNorm = normalize(p.nombre);

        if (barrasNorm && barrasNorm === searchNormalized)
          return { p, score: 20000 };
        if (internoNorm && internoNorm === searchNormalized)
          return { p, score: 10000 };

        let score = 0;
        if (barrasNorm && barrasNorm.includes(searchNormalized)) score += 5000;
        if (internoNorm && internoNorm.includes(searchNormalized)) score += 2000;

        const todasEnNombre = tokens.every((t) => nombreNorm.includes(t));
        if (todasEnNombre) score += 1;

        return { p, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.p);
  }, [productos, deferredBusqueda, filtrosMarcas, filtrosProveedores, soloStockBajo]);

  const totalPages = Math.max(1, Math.ceil(filteredProductos.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const currentProductos = filteredProductos.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE,
  );

  const goToPage = (page: number) => {
    if (page >= 1 && page <= totalPages) setCurrentPage(page);
  };

  const hayFiltrosActivos =
    filtrosMarcas.length > 0 ||
    filtrosProveedores.length > 0 ||
    soloStockBajo ||
    busqueda.trim().length > 0;

  return {
    busqueda,
    setBusqueda,
    filtrosMarcas,
    filtrosProveedores,
    soloStockBajo,
    setSoloStockBajo,
    toggleStockBajo,
    busquedaMarca,
    setBusquedaMarca,
    busquedaProveedor,
    setBusquedaProveedor,
    toggleMarca,
    toggleProveedor,
    limpiarFiltros,
    hayFiltrosActivos,
    currentPage: safePage,
    setCurrentPage,
    goToPage,
    totalPages,
    filteredProductos,
    currentProductos,
  };
}
