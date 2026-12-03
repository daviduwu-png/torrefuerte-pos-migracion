import { useState, useCallback, useEffect, useMemo } from "react";
import { api, Producto } from "../../../../../api/tauri";
import { notify } from "../../../../../utils/sileo";

const PAGE_SIZE = 50;

export function usePedidos() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [topVendidosIds, setTopVendidosIds] = useState<number[]>([]);
  const [proveedores, setProveedores] = useState<string[]>([]);
  const [marcas, setMarcas] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const cargarDatos = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, provRes, marcasRes, topRes] = await Promise.all([
        api.consultarProductos({ limit: 0 }),
        api.obtenerProveedores(),
        api.obtenerMarcas(),
        api.obtenerProductosMasVendidos(150),
      ]);

      if (prodRes.success && prodRes.data) setProductos(prodRes.data);
      if (provRes.success && provRes.data) setProveedores(provRes.data);
      if (marcasRes.success && marcasRes.data) setMarcas(marcasRes.data);
      if (topRes.success && topRes.data) setTopVendidosIds(topRes.data);
    } catch (error) {
      console.error("Error cargando datos de pedidos:", error);
      notify.error({
        title: "Error al cargar datos",
        description: "No se pudieron obtener los productos. Verifica la conexión.",
        duration: 6000,
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  // ── Derivados memoizados: solo se recalculan si cambia `productos` o `topVendidosIds` ──
  const stockCritico = useMemo(
    () => productos.filter((p) => p.stock > 0 && p.stock <= 5),
    [productos],
  );

  const sinStock = useMemo(
    () => productos.filter((p) => p.stock <= 0),
    [productos],
  );

  // Productos realmente más vendidos en los últimos 90 días (conservando el ranking real)
  const masVendidos = useMemo(() => {
    if (topVendidosIds.length === 0) return [];
    const byId = new Map<number, Producto>();
    for (const p of productos) byId.set(p.id, p);
    const ordered: Producto[] = [];
    for (const id of topVendidosIds) {
      const item = byId.get(id);
      if (item) ordered.push(item);
    }
    return ordered;
  }, [productos, topVendidosIds]);

  return {
    productos,
    proveedores,
    marcas,
    loading,
    cargarDatos,
    stockCritico,
    sinStock,
    masVendidos,
    PAGE_SIZE,
  };
}
