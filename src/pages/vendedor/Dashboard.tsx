import { useState, useEffect } from "react";
import {
  useCarrito,
  useBusqueda,
  useVenta,
  BusquedaPanel,
  CarritoPanel,
} from "./dashboard";
import { MetodoPago } from "./dashboard/types";
import VerificarPrecios from "./VerificarPrecios";

export default function VendedorDashboard() {
  const {
    carrito,
    agregarAlCarrito,
    eliminarDelCarrito,
    actualizarCantidad,
    editarPrecio,
    calcularTotal,
    vaciarCarrito,
  } = useCarrito();

  const {
    busqueda,
    resultados,
    searchInputRef,
    buscarProducto,
    handleKeyDown,
    limpiarBusqueda,
  } = useBusqueda();

  const [metodoPago, setMetodoPago] = useState<MetodoPago>("Efectivo");
  const [dineroRecibido, setDineroRecibido] = useState("");
  const [procesando, setProcesando] = useState(false);
  const [isVerificarPreciosOpen, setIsVerificarPreciosOpen] = useState(false);
  const [mostrarPrecioCompra, setMostrarPrecioCompra] = useState<boolean>(() => {
    try {
      return localStorage.getItem("tf_vendedor_mostrar_precio_compra") === "1";
    } catch {
      return false;
    }
  });

  const toggleMostrarPrecioCompra = () => {
    setMostrarPrecioCompra((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("tf_vendedor_mostrar_precio_compra", next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    searchInputRef.current?.focus();
  }, [searchInputRef]);

  const handleSeleccionarProducto = (
    producto: Parameters<typeof agregarAlCarrito>[0],
  ) => {
    agregarAlCarrito(producto);
    limpiarBusqueda();
  };

  const { procesarVenta } = useVenta({
    carrito,
    metodoPago,
    dineroRecibido,
    calcularTotal,
    onVentaExitosa: () => {
      vaciarCarrito();
      setDineroRecibido("");
      setMetodoPago("Efectivo");
      setProcesando(false);
    },
    focusSearch: () => searchInputRef.current?.focus(),
  });

  const handleProcesarVenta = async () => {
    setProcesando(true);
    await procesarVenta();
    setProcesando(false);
  };

  useEffect(() => {
    const handleShortcuts = (e: KeyboardEvent) => {
      if (document.querySelector(".swal2-container")) return;

      if (e.key === "F2") {
        e.preventDefault();
        setIsVerificarPreciosOpen(false);
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else if (e.key === "F4") {
        e.preventDefault();
        setIsVerificarPreciosOpen((prev) => !prev);
      } else if (
        (e.key === "F9" || (e.ctrlKey && e.key === "Enter")) &&
        !isVerificarPreciosOpen &&
        !procesando &&
        carrito.length > 0
      ) {
        e.preventDefault();
        handleProcesarVenta();
      }
    };

    window.addEventListener("keydown", handleShortcuts);
    return () => window.removeEventListener("keydown", handleShortcuts);
  }, [
    isVerificarPreciosOpen,
    procesando,
    carrito.length,
    handleProcesarVenta,
    searchInputRef,
  ]);

  return (
    <>
      <div className="flex flex-col lg:flex-row gap-3.5 xl:gap-4 lg:h-full min-h-0 w-full overflow-y-auto lg:overflow-hidden">
        <BusquedaPanel
          busqueda={busqueda}
          resultados={resultados}
          searchInputRef={searchInputRef}
          onBusquedaChange={buscarProducto}
          onKeyDown={(e) => handleKeyDown(e, handleSeleccionarProducto)}
          onSeleccionar={handleSeleccionarProducto}
          onVerificarPrecios={() => setIsVerificarPreciosOpen(true)}
          mostrarPrecioCompra={mostrarPrecioCompra}
          onTogglePrecioCompra={toggleMostrarPrecioCompra}
        />

        <CarritoPanel
          carrito={carrito}
          metodoPago={metodoPago}
          dineroRecibido={dineroRecibido}
          total={calcularTotal()}
          procesando={procesando}
          onVaciarCarrito={vaciarCarrito}
          onEliminarItem={eliminarDelCarrito}
          onActualizarCantidad={actualizarCantidad}
          onEditarPrecio={editarPrecio}
          onMetodoPagoChange={setMetodoPago}
          onDineroRecibidoChange={setDineroRecibido}
          onProcesarVenta={handleProcesarVenta}
        />
      </div>

      <VerificarPrecios
        isOpen={isVerificarPreciosOpen}
        onClose={() => setIsVerificarPreciosOpen(false)}
        mostrarPrecioCompra={mostrarPrecioCompra}
        onTogglePrecioCompra={toggleMostrarPrecioCompra}
      />
    </>
  );
}
