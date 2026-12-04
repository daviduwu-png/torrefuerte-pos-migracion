import { useState, useCallback, useRef } from "react";
import { api } from "../../../../api/tauri";
import { Producto } from "../types";

interface UseBusquedaReturn {
  busqueda: string;
  resultados: Producto[];
  buscando: boolean;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  buscarProducto: (query: string) => void;
  handleKeyDown: (
    e: React.KeyboardEvent<HTMLInputElement>,
    onProductoSeleccionado: (producto: Producto) => void,
  ) => Promise<void>;
  limpiarBusqueda: () => void;
}

export function useBusqueda(): UseBusquedaReturn {
  const [busqueda, setBusqueda] = useState("");
  const [resultados, setResultados] = useState<Producto[]>([]);
  const [buscando, setBuscando] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSearchQuery = useRef("");
  const requestIdRef = useRef(0);

  const ejecutarBusqueda = useCallback(async (query: string) => {
    const trimmed = query.trim();
    if (trimmed.length < 1) {
      setResultados([]);
      setBuscando(false);
      lastSearchQuery.current = "";
      return;
    }

    const reqId = ++requestIdRef.current;
    setBuscando(true);
    try {
      const res = await api.buscarProducto(trimmed);
      // Descartar respuesta si el usuario ya escribio una consulta mas reciente
      if (reqId !== requestIdRef.current) return;

      if (res.success && res.data && res.data.length > 0) {
        setResultados(res.data.slice(0, 10));
      } else {
        setResultados([]);
      }
      lastSearchQuery.current = trimmed;
    } catch (error) {
      if (reqId !== requestIdRef.current) return;
      console.error("Error buscando producto:", error);
      setResultados([]);
      lastSearchQuery.current = trimmed;
    } finally {
      if (reqId === requestIdRef.current) {
        setBuscando(false);
      }
    }
  }, []);

  const buscarProducto = useCallback(
    (query: string) => {
      setBusqueda(query);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (query.trim().length < 1) {
        requestIdRef.current++;
        setResultados([]);
        setBuscando(false);
        lastSearchQuery.current = "";
        return;
      }
      setBuscando(true);
      // 90ms aprovecha la velocidad de SQLite local sin saturar el IPC
      debounceRef.current = setTimeout(() => {
        ejecutarBusqueda(query);
      }, 90);
    },
    [ejecutarBusqueda],
  );

  const handleKeyDown = useCallback(
    async (
      e: React.KeyboardEvent<HTMLInputElement>,
      onProductoSeleccionado: (producto: Producto) => void,
    ) => {
      if (e.key !== "Enter") return;

      const currentQuery = busqueda.trim();
      if (currentQuery.length === 0) return;

      if (currentQuery === lastSearchQuery.current && resultados.length > 0) {
        onProductoSeleccionado(resultados[0]);
        lastSearchQuery.current = "";
        return;
      }

      if (debounceRef.current) clearTimeout(debounceRef.current);
      const reqId = ++requestIdRef.current;
      setBuscando(true);

      try {
        const res = await api.buscarProducto(currentQuery);
        if (reqId !== requestIdRef.current) return;

        if (res.success && res.data && res.data.length > 0) {
          setResultados(res.data.slice(0, 10));
        } else {
          setResultados([]);
        }
        lastSearchQuery.current = currentQuery;
      } catch (error) {
        if (reqId !== requestIdRef.current) return;
        console.error("Error buscando producto:", error);
        setResultados([]);
        lastSearchQuery.current = currentQuery;
      } finally {
        if (reqId === requestIdRef.current) {
          setBuscando(false);
        }
      }
    },
    [busqueda, resultados],
  );

  const limpiarBusqueda = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    requestIdRef.current++;
    setBusqueda("");
    setResultados([]);
    setBuscando(false);
    lastSearchQuery.current = "";
    searchInputRef.current?.focus();
  }, []);

  return {
    busqueda,
    resultados,
    buscando,
    searchInputRef,
    buscarProducto,
    handleKeyDown,
    limpiarBusqueda,
  };
}
