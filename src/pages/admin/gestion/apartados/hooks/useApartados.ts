import { useState, useCallback, useEffect, useRef } from "react";
import { api, Apartado } from "../../../../../api/tauri";
import { notify } from "../../../../../utils/sileo";

export function useApartados(isActive = true) {
  const [apartados, setApartados] = useState<Apartado[]>([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusquedaRaw] = useState("");
  const [estadoFiltro, setEstadoFiltro] = useState<string>("");
  const requestSeqRef = useRef(0);

  const cargarApartados = useCallback(async (estado?: string) => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    try {
      const res = await api.listarApartados(estado || undefined, undefined);
      if (seq !== requestSeqRef.current) return;
      if (res.success && res.data) {
        setApartados(res.data);
      } else {
        setApartados([]);
      }
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      console.error("Error al cargar apartados:", err);
      notify.error({
        title: "Error",
        description: "No se pudieron cargar los apartados.",
        duration: 5000,
      });
    } finally {
      if (seq === requestSeqRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isActive) {
      cargarApartados(estadoFiltro);
    }
  }, [cargarApartados, estadoFiltro, isActive]);

  const recargar = useCallback(() => {
    cargarApartados(estadoFiltro);
  }, [cargarApartados, estadoFiltro]);

  return {
    apartados,
    loading,
    busqueda,
    setBusqueda: setBusquedaRaw,
    estadoFiltro,
    setFiltroEstado: setEstadoFiltro,
    recargar,
  };
}
