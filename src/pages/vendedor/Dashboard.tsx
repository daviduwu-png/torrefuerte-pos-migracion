import { useState, useEffect, useCallback, useRef } from "react";
import {
  useCarrito,
  useBusqueda,
  useVenta,
  BusquedaPanel,
  CarritoPanel,
} from "./dashboard";
import { usePrecioCompraVisibility } from "./dashboard/hooks/usePrecioCompraVisibility";
import { MetodoPago } from "./dashboard/types";
import VerificarPrecios from "./VerificarPrecios";
import { StyledSwal as Swal } from "../../utils/swal";

export default function VendedorDashboard() {
  const {
    carrito,
    agregarAlCarrito,
    eliminarDelCarrito,
    actualizarCantidad,
    establecerCantidad,
    editarPrecio,
    calcularTotal,
    vaciarCarrito,
  } = useCarrito();

  const {
    busqueda,
    resultados,
    buscando,
    searchInputRef,
    buscarProducto,
    handleKeyDown,
    limpiarBusqueda,
  } = useBusqueda();

  const [metodoPago, setMetodoPago] = useState<MetodoPago>("Efectivo");
  const [dineroRecibido, setDineroRecibido] = useState("");
  const [procesando, setProcesando] = useState(false);
  const procesandoRef = useRef(false);
  const [isVerificarPreciosOpen, setIsVerificarPreciosOpen] = useState(false);
  const { mostrarPrecioCompra, toggleMostrarPrecioCompra } =
    usePrecioCompraVisibility();

  useEffect(() => {
    searchInputRef.current?.focus();
  }, [searchInputRef]);

  const handleSeleccionarProducto = useCallback(
    (producto: Parameters<typeof agregarAlCarrito>[0]) => {
      agregarAlCarrito(producto);
      limpiarBusqueda();
    },
    [agregarAlCarrito, limpiarBusqueda],
  );

  const handleVentaExitosa = useCallback(() => {
    vaciarCarrito();
    setDineroRecibido("");
    setMetodoPago("Efectivo");
  }, [vaciarCarrito]);

  const handleVaciarCarrito = useCallback(async () => {
    if (carrito.length === 0) return;
    if (carrito.length === 1) {
      vaciarCarrito();
      setDineroRecibido("");
      return;
    }

    const res = await Swal.fire({
      icon: "warning",
      title: "¿Vaciar carrito?",
      text: `Se eliminarán ${carrito.length} artículos de la venta actual.`,
      showCancelButton: true,
      confirmButtonText: "Sí, vaciar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#e11d48",
    });

    if (res.isConfirmed) {
      vaciarCarrito();
      setDineroRecibido("");
      searchInputRef.current?.focus();
    }
  }, [carrito.length, vaciarCarrito, searchInputRef]);

  const focusSearch = useCallback(() => {
    searchInputRef.current?.focus();
  }, [searchInputRef]);

  const { procesarVenta } = useVenta({
    carrito,
    metodoPago,
    dineroRecibido,
    calcularTotal,
    onVentaExitosa: handleVentaExitosa,
    focusSearch,
  });

  const handleProcesarVenta = useCallback(async () => {
    if (procesandoRef.current) return;
    procesandoRef.current = true;
    setProcesando(true);
    try {
      await procesarVenta();
    } finally {
      procesandoRef.current = false;
      setProcesando(false);
    }
  }, [procesarVenta]);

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
        !procesandoRef.current &&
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
          buscando={buscando}
          searchInputRef={searchInputRef}
          onBusquedaChange={buscarProducto}
          onLimpiarBusqueda={limpiarBusqueda}
          onKeyDown={(e) => handleKeyDown(e, handleSeleccionarProducto)}
          onSeleccionar={handleSeleccionarProducto}
          onVerificarPrecios={() => setIsVerificarPreciosOpen(true)}
          mostrarPrecioCompra={mostrarPrecioCompra}
        />

        <CarritoPanel
          carrito={carrito}
          metodoPago={metodoPago}
          dineroRecibido={dineroRecibido}
          total={calcularTotal()}
          procesando={procesando}
          onVaciarCarrito={handleVaciarCarrito}
          onEliminarItem={eliminarDelCarrito}
          onActualizarCantidad={actualizarCantidad}
          onEstablecerCantidad={establecerCantidad}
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
        onAgregarAlCarrito={agregarAlCarrito}
      />
    </>
  );
}
