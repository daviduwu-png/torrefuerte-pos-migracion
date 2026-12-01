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

  useEffect(() => {
    searchInputRef.current?.focus();
  }, [searchInputRef]);

  const handleSeleccionarProducto = (producto: Parameters<typeof agregarAlCarrito>[0]) => {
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

  // Atajos de teclado rapidos para mostrador: F2 buscar, F4 verificar precios, F9 / Ctrl+Enter cobrar
  useEffect(() => {
    const handleShortcuts = (e: KeyboardEvent) => {
      // No interceptar si hay un SweetAlert abierto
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
  }, [isVerificarPreciosOpen, procesando, carrito.length, handleProcesarVenta, searchInputRef]);

  return (
    <>
      <div className="flex flex-col lg:flex-row gap-6 h-full min-h-0 w-full animate-in fade-in duration-300">
        <BusquedaPanel
          busqueda={busqueda}
          resultados={resultados}
          searchInputRef={searchInputRef}
          onBusquedaChange={buscarProducto}
          onKeyDown={(e) => handleKeyDown(e, handleSeleccionarProducto)}
          onSeleccionar={handleSeleccionarProducto}
          onVerificarPrecios={() => setIsVerificarPreciosOpen(true)}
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
      />
    </>
  );
}
