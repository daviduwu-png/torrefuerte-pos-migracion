import { useState, useCallback, useEffect } from "react";

const STORAGE_KEY = "tf_vendedor_mostrar_precio_compra";
const SYNC_EVENT = "tf:precio-compra-changed";

function readStored(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function usePrecioCompraVisibility() {
  const [mostrarPrecioCompra, setMostrarPrecioCompra] =
    useState<boolean>(readStored);

  useEffect(() => {
    const onSync = () => setMostrarPrecioCompra(readStored());
    window.addEventListener(SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, []);

  const toggleMostrarPrecioCompra = useCallback(() => {
    const next = !readStored();
    try {
      localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
    } catch {
      // Ignorar errores de almacenamiento
    }
    setMostrarPrecioCompra(next);
    window.dispatchEvent(new Event(SYNC_EVENT));
  }, []);

  return { mostrarPrecioCompra, toggleMostrarPrecioCompra };
}
