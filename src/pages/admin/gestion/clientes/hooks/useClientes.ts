import { useState, useCallback, useEffect, useRef } from "react";
import { api, Cliente, CuentaPorCobrar, ResumenDeudas } from "../../../../../api/tauri";
import { notify } from "../../../../../utils/sileo";

export function useClientes() {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusquedaRaw] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestSeqRef = useRef(0);
  const busquedaRef = useRef("");

  const cargarClientes = useCallback(async (query?: string) => {
    const seq = ++requestSeqRef.current;
    const term = query !== undefined ? query : busquedaRef.current;
    setLoading(true);
    try {
      const res = await api.listarClientes(term.trim() || undefined);
      if (seq !== requestSeqRef.current) return;
      if (res.success && res.data) setClientes(res.data);
      else setClientes([]);
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      console.error("Error al cargar clientes:", err);
      notify.error({
        title: "Error",
        description: "No se pudieron cargar los clientes.",
        duration: 5000,
      });
    } finally {
      if (seq === requestSeqRef.current) setLoading(false);
    }
  }, []);

  const setBusqueda = useCallback(
    (q: string) => {
      setBusquedaRaw(q);
      busquedaRef.current = q;
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        cargarClientes(q);
      }, 220);
    },
    [cargarClientes],
  );

  useEffect(() => {
    cargarClientes();
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [cargarClientes]);

  const recargar = useCallback(() => {
    cargarClientes(busquedaRef.current);
  }, [cargarClientes]);

  return { clientes, loading, busqueda, setBusqueda, recargar };
}

export function useCuentas(clienteId?: number) {
  const [cuentas, setCuentas] = useState<CuentaPorCobrar[]>([]);
  const [resumen, setResumen] = useState<ResumenDeudas | null>(null);
  const [loading, setLoading] = useState(true);

  const cargarCuentas = useCallback(async () => {
    setLoading(true);
    try {
      const [cuentasRes, resumenRes] = await Promise.all([
        api.listarCuentas(clienteId, undefined),
        api.obtenerResumenDeudas(),
      ]);
      if (cuentasRes.success && cuentasRes.data) setCuentas(cuentasRes.data);
      if (resumenRes.success && resumenRes.data) setResumen(resumenRes.data);
    } catch (err) {
      console.error("Error al cargar cuentas:", err);
    } finally {
      setLoading(false);
    }
  }, [clienteId]);

  useEffect(() => {
    cargarCuentas();
  }, [cargarCuentas]);

  return { cuentas, resumen, loading, recargar: cargarCuentas };
}
