import { useState, useCallback } from "react";
import { Producto, CarritoItem } from "../types";
import { StyledSwal as Swal } from "../../../../utils/swal";
import { notify } from "../../../../utils/sileo";

interface UseCarritoReturn {
  carrito: CarritoItem[];
  agregarAlCarrito: (producto: Producto) => void;
  eliminarDelCarrito: (id: number) => void;
  actualizarCantidad: (id: number, delta: number) => void;
  establecerCantidad: (id: number, cantidad: number) => void;
  editarPrecio: (id: number, precioActual: number) => Promise<void>;
  calcularTotal: () => number;
  vaciarCarrito: () => void;
}

export function esUnidadDecimal(tipoMedida?: string): boolean {
  if (!tipoMedida) return false;
  const t = tipoMedida.toUpperCase();
  return (
    t === "METRO" ||
    t === "KILO" ||
    t === "LITRO" ||
    t === "GALON" ||
    t === "GRANEL" ||
    t === "PESO"
  );
}

export function useCarrito(): UseCarritoReturn {
  const [carrito, setCarrito] = useState<CarritoItem[]>([]);

  const agregarAlCarrito = useCallback((producto: Producto) => {
    setCarrito((prev) => {
      const existente = prev.find((item) => item.id === producto.id);
      const step = esUnidadDecimal(producto.tipo_medida) ? 0.25 : 1;
      if (existente) {
        return prev.map((item) =>
          item.id === producto.id
            ? { ...item, cantidad: Number((item.cantidad + step).toFixed(4)) }
            : item,
        );
      }
      // Decimales arrancan en 0.25, enteros en 1
      const cantidadInicial = esUnidadDecimal(producto.tipo_medida) ? 0.25 : 1;
      return [
        ...prev,
        {
          id: producto.id,
          producto: { ...producto },
          cantidad: cantidadInicial,
        },
      ];
    });
  }, []);

  const eliminarDelCarrito = useCallback((id: number) => {
    setCarrito((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const actualizarCantidad = useCallback((id: number, delta: number) => {
    setCarrito((prev) => {
      const item = prev.find((i) => i.id === id);
      if (!item) return prev;

      const esDecimal = esUnidadDecimal(item.producto.tipo_medida);
      const minCantidad = esDecimal ? 0.25 : 1;
      const nuevaCantidad = Number((item.cantidad + delta).toFixed(4));

      if (nuevaCantidad < minCantidad) {
        return prev.filter((i) => i.id !== id);
      }

      return prev.map((i) =>
        i.id === id ? { ...i, cantidad: nuevaCantidad } : i,
      );
    });
  }, []);

  const establecerCantidad = useCallback((id: number, cantidad: number) => {
    if (!Number.isFinite(cantidad) || cantidad <= 0) return;
    setCarrito((prev) =>
      prev.map((i) => {
        if (i.id !== id) return i;
        const esDecimal = esUnidadDecimal(i.producto.tipo_medida);
        const normalizada = esDecimal
          ? Math.max(0.01, Number(cantidad.toFixed(4)))
          : Math.max(1, Math.round(cantidad));
        return { ...i, cantidad: normalizada };
      }),
    );
  }, []);

  const editarPrecio = useCallback(async (id: number, precioActual: number) => {
    const { value: nuevoPrecio } = await Swal.fire({
      title: "Precio Preferencial",
      input: "number",
      inputLabel: "Ingrese el nuevo precio unitario",
      inputValue: precioActual,
      showCancelButton: true,
      confirmButtonText: "Aplicar",
      cancelButtonText: "Cancelar",
      inputValidator: (value) => {
        if (!value || parseFloat(value) < 0) {
          return "El precio no puede ser negativo";
        }
        return null;
      },
    });

    if (nuevoPrecio !== undefined && nuevoPrecio !== "") {
      const precioFinal = parseFloat(nuevoPrecio);
      if (isNaN(precioFinal) || precioFinal < 0) return;

      setCarrito((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                producto: { ...item.producto, precio_venta: precioFinal },
              }
            : item,
        ),
      );

      notify.success({
        title: "Precio actualizado",
        description: `Nuevo precio unitario: $${precioFinal.toFixed(2)}`,
        duration: 2500,
      });
    }
  }, []);

  const calcularTotal = useCallback(
    () =>
      carrito.reduce(
        (total, item) => total + item.producto.precio_venta * item.cantidad,
        0,
      ),
    [carrito],
  );

  const vaciarCarrito = useCallback(() => setCarrito([]), []);

  return {
    carrito,
    agregarAlCarrito,
    eliminarDelCarrito,
    actualizarCantidad,
    establecerCantidad,
    editarPrecio,
    calcularTotal,
    vaciarCarrito,
  };
}
