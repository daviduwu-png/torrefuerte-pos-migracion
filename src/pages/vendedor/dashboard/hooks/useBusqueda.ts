import { useState, useCallback, useRef } from "react";
import { api } from "../../../../api/tauri";
import { Producto } from "../types";

interface UseBusquedaReturn {
  busqueda: string;
  resultados: Producto[];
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
  const searchInputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSearchQuery = useRef("");
  const requestIdRef = useRef(0);

  const ejecutarBusqueda = useCallback(async (query: string) => {
    const trimmed = query.trim();
    if (trimmed.length < 1) {
      setResultados([]);
      lastSearchQuery.current = "";
      return;
    }

    const reqId = ++requestIdRef.current;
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
    }
  }, []);

  const buscarProducto = useCallback(
    (query: string) => {
      setBusqueda(query);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (query.trim().length < 1) {
        requestIdRef.current++;
        setResultados([]);
        lastSearchQuery.current = "";
        return;
      }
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
      }
    },
    [busqueda, resultados],
  );

  const limpiarBusqueda = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    requestIdRef.current++;
    setBusqueda("");
    setResultados([]);
    lastSearchQuery.current = "";
    searchInputRef.current?.focus();
  }, []);

  return {
    busqueda,
    resultados,
    searchInputRef,
    buscarProducto,
    handleKeyDown,
    limpiarBusqueda,
  };
}
