import { useState, useEffect } from "react";
import {

  FileDown,
  User,
  FileX,
  Loader2,
  Package,
  History,
} from "lucide-react";
import { notify } from "../../../utils/sileo";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { getPdfLogoBase64 } from "../../../utils/pdfLogo";
import { api } from "../../../api/tauri";
import { Select } from "../../../components/ui/Select";
import { useClientes } from "./clientes/hooks/useClientes";

import { useCotizacion } from "./cotizaciones/hooks/useCotizacion";
import { BusquedaCotizacion } from "./cotizaciones/components/BusquedaCotizacion";
import { ItemCotizacionRow } from "./cotizaciones/components/ItemCotizacionRow";
import { HistorialCotizacionesModal } from "./cotizaciones/components/HistorialCotizacionesModal";

interface CotizacionesTabProps {
  isActive?: boolean;
}

export default function CotizacionesTab({ isActive = true }: CotizacionesTabProps) {
  const [clienteId, setClienteId] = useState("");
  const [generandoPdf, setGenerandoPdf] = useState(false);
  const [guardandoEnSistema, setGuardandoEnSistema] = useState(false);
  const [creandoApartado, setCreandoApartado] = useState(false);
  const [historialOpen, setHistorialOpen] = useState(false);
  const { clientes, loading: cargandoClientes, recargar: recargarClientes } = useClientes();

  // Refrescar catálogo de clientes al activar el tab (por si se creó/editó uno en Clientes)
  useEffect(() => {
    if (isActive) {
      recargarClientes();
    }
  }, [isActive, recargarClientes]);

  const {
    items,
    busqueda,
    resultados,
    buscando,
    searchInputRef,
    setBusqueda,
    agregarProducto,
    actualizarCantidad,
    editarPrecio,
    eliminar,
    vaciar,
    cargarCotizacion,
    total,
  } = useCotizacion();

  useEffect(() => {
    const checkLocalStorage = () => {
      const data = localStorage.getItem("cotizacion_a_cargar");
      if (data) {
        try {
          const parsed = JSON.parse(data);
          if (parsed.items && Array.isArray(parsed.items)) {
            cargarCotizacion(parsed.items);
            if (parsed.clienteId) {
              setClienteId(parsed.clienteId.toString());
            } else {
              setClienteId("");
            }
          }
        } catch (e) {}
        localStorage.removeItem("cotizacion_a_cargar");
      }
    };

    // Verificar al montar
    checkLocalStorage();

    // Como el componente ya no se desmonta, escuchamos el evento para volver a verificar
    window.addEventListener("cambiarTabGestion", checkLocalStorage);
    return () => window.removeEventListener("cambiarTabGestion", checkLocalStorage);
  }, [cargarCotizacion]);

  const handleGuardarYGenerar = async () => {
    if (items.length === 0) {
      notify.warning({
        title: "Sin productos",
        description: "Agrega al menos un producto a la cotización.",
        duration: 4000,
      });
      return;
    }

    setGenerandoPdf(true);
    setGuardandoEnSistema(true);
    let nuevoIdCotizacion = "";

    try {
      // 1. Guardar en Sistema
      const clienteIdNum = clienteId ? parseInt(clienteId) : undefined;
      const res = await api.guardarCotizacion({
        cliente_id: !isNaN(clienteIdNum ?? NaN) ? clienteIdNum : undefined,
        cliente_ref:
          clienteId && isNaN(clienteIdNum ?? NaN) ? clienteId : undefined,
        items: items.map((i) => ({
          producto_id: i.producto.id,
          cantidad: i.cantidad,
          precio_unitario: i.precioUnitario,
        })),
        notas: undefined,
      });

      if (!res.success) {
        notify.error({
          title: "Error",
          description: res.message,
          duration: 6000,
        });
        setGenerandoPdf(false);
        setGuardandoEnSistema(false);
        return;
      }

      nuevoIdCotizacion = res.data?.toString() || "";

      // 2. Generar PDF
      const doc = new jsPDF();

      try {
        const logoBase64 = await getPdfLogoBase64();
        if (logoBase64) {
          doc.addImage(logoBase64, "PNG", 14, 10, 40, 40);
        }
      } catch (e) {
        console.warn("No se pudo cargar el logo:", e);
      }

      doc.setFontSize(22);
      doc.setTextColor(192, 57, 43);
      doc.text("Ferretería Torre Fuerte", 60, 24);

      doc.setFontSize(14);
      doc.setTextColor(80, 80, 80);
      doc.text(`Cotización #${nuevoIdCotizacion}`, 60, 32);

      doc.setFontSize(11);
      const fechaActual = new Date();
      const fechaFormateada = fechaActual.toLocaleDateString("es-MX", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
      const horaFormateada = fechaActual.toLocaleTimeString("es-MX", {
        hour12: false,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });

      let nombreClienteAMostrar = clienteId;
      if (clienteId && !isNaN(parseInt(clienteId))) {
        try {
          const cliRes = await api.obtenerCliente(parseInt(clienteId));
          if (cliRes.success && cliRes.data) {
            nombreClienteAMostrar = `CL-${String(cliRes.data.id).padStart(3, "0")} - ${cliRes.data.nombre}`;
          }
        } catch (e) {
          console.warn("No se pudo obtener el nombre del cliente", e);
        }
      }

      doc.text(`Fecha: ${fechaFormateada} ${horaFormateada}`, 196, 24, {
        align: "right",
      });
      if (nombreClienteAMostrar) {
        doc.text(`Cliente: ${nombreClienteAMostrar}`, 60, 40);
      }

      const tableData = items.map((item, index) => [
        index + 1,
        item.producto.nombre,
        item.producto.codigo_interno || item.producto.id,
        `$${item.precioUnitario.toFixed(2)}`,
        item.cantidad,
        `$${(item.precioUnitario * item.cantidad).toFixed(2)}`,
      ]);

      autoTable(doc, {
        startY: 55,
        head: [
          ["#", "Producto", "Código", "Precio Unit.", "Cantidad", "Subtotal"],
        ],
        body: tableData,
        theme: "striped",
        headStyles: { fillColor: [192, 57, 43] },
        styles: { fontSize: 10 },
        columnStyles: {
          0: { cellWidth: 10 },
          3: { halign: "right" },
          4: { halign: "center" },
          5: { halign: "right" },
        },
      });

      const finalY = (doc as any).lastAutoTable.finalY + 10;
      doc.setFontSize(14);
      doc.setTextColor(0, 0, 0);
      doc.text(`Total de Cotización: $${total.toFixed(2)}`, 14, finalY);

      const idClienteFormat =
        clienteId && !isNaN(parseInt(clienteId))
          ? `CL-${String(clienteId).padStart(3, "0")}`
          : "Mostrador";
      const fechaArchivo = fechaActual
        .toLocaleDateString("es-MX", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        })
        .replace(/\//g, "-");
      const timeStr = horaFormateada.replace(/:/g, "");

      doc.save(
        `Cotizacion_${nuevoIdCotizacion}_${idClienteFormat}_${fechaArchivo}_${timeStr}.pdf`,
      );

      notify.success({
        title: "Cotización Generada",
        description: `Cotización #${nuevoIdCotizacion} guardada y exportada correctamente.`,
      });

      vaciar();
      setClienteId("");
    } catch (error) {
      console.error(error);
      notify.error({
        title: "Error",
        description: "Hubo un error al procesar la cotización.",
      });
    } finally {
      setGenerandoPdf(false);
      setGuardandoEnSistema(false);
    }
  };

  const handleConvertirApartado = async () => {
    if (items.length === 0) {
      notify.warning({
        title: "Sin productos",
        description: "Agrega al menos un producto.",
        duration: 4000,
      });
      return;
    }
    const clienteIdNum = parseInt(clienteId);
    if (isNaN(clienteIdNum)) {
      notify.warning({
        title: "Cliente Requerido",
        description:
          "Debes ingresar un ID de cliente válido (número) para crear un apartado.",
        duration: 5000,
      });
      return;
    }

    setCreandoApartado(true);
    try {
      const res = await api.crearApartado({
        cliente_id: clienteIdNum,
        items: items.map((i) => ({
          producto_id: i.producto.id,
          cantidad: i.cantidad,
          precio_unitario: i.precioUnitario,
        })),
        notas: "Creado desde Cotización",
      });

      if (res.success) {
        notify.success({
          title: "Apartado Creado",
          description: res.message,
          duration: 6000,
        });
        vaciar();
        setClienteId("");
      } else {
        notify.error({
          title: "Error",
          description: res.message,
          duration: 6000,
        });
      }
    } catch {
      notify.error({
        title: "Error",
        description: "Fallo al conectar con el servidor.",
        duration: 6000,
      });
    } finally {
      setCreandoApartado(false);
    }
  };

  const clienteOptions = [
    {
      value: "",
      label: "-- Cliente de Mostrador --",
      searchText: "mostrador general publico",
    },
    ...clientes.map((c) => ({
      value: c.id.toString(),
      label: `CL-${String(c.id).padStart(3, "0")} - ${c.nombre}`,
      searchText: `${c.nombre} CL-${String(c.id).padStart(3, "0")} ${c.telefono || ""}`,
    })),
  ];

  return (
    <div className="flex flex-col lg:flex-row gap-4 lg:gap-6 lg:h-full min-h-0 flex-1 animate-in fade-in duration-300">
      {/* Lado izquierdo: Sidebar */}
      <div className="bg-[#0E0E15] border border-white/[0.08] rounded-2xl shrink-0 w-full lg:w-72 xl:w-80 flex flex-col relative z-20">
        <div className="p-4 sm:p-5 flex flex-col gap-5 lg:h-full overflow-y-auto custom-scrollbar min-h-0">
          {/* Header del sidebar */}
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-slate-400 min-w-0">Presupuesto y apartados</p>

            <button
              onClick={() => setHistorialOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#14141E] hover:bg-white/[0.08] border border-white/12 rounded-xl text-xs font-bold text-slate-200 transition-colors shrink-0"
            >
              <History className="w-3.5 h-3.5 text-violet-400" />
              Historial
            </button>
          </div>

          <div className="border-t border-white/[0.08]" />

          {/* Selector de Cliente */}
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase mb-2.5 tracking-widest flex items-center gap-2">
              <User className="w-3.5 h-3.5 text-violet-400" />
              Cliente
            </label>

            <Select
              value={clienteId}
              onChange={setClienteId}
              options={clienteOptions}
              searchable
              searchPlaceholder="Buscar cliente por nombre o folio..."
              placeholder={cargandoClientes ? "Cargando..." : "-- Cliente de Mostrador --"}
              disabled={cargandoClientes}
              accent="violet"
              className="w-full"
            />
          </div>

          <div className="border-t border-white/[0.08]" />

          {/* Buscador de Productos */}
          <BusquedaCotizacion
            busqueda={busqueda}
            resultados={resultados}
            buscando={buscando}
            searchInputRef={searchInputRef}
            onBusquedaChange={setBusqueda}
            onSeleccionar={agregarProducto}
          />
        </div>
      </div>

      {/* Lado derecho: Lista de productos en cotización */}
      <div className="bg-[#0E0E15] rounded-2xl overflow-hidden border border-white/[0.08] flex-1 flex flex-col min-h-[360px] lg:min-h-0 relative z-10">
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex flex-wrap justify-between items-center gap-2 shrink-0 bg-[#0A0A10]">
          <h3 className="text-sm font-bold text-white">
            Productos Seleccionados{" "}
            <span className="text-slate-400 font-medium">
              ({items.length})
            </span>
          </h3>
          <div className="text-lg font-bold text-emerald-400 font-mono">
            Total: ${total.toFixed(2)}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
          {items.length === 0 ? (
            <div className="h-full min-h-[220px] flex flex-col items-center justify-center gap-3 text-slate-500 border-2 border-dashed border-white/[0.08] rounded-xl">
              <FileX className="w-10 h-10 opacity-40" />
              <p className="text-sm">
                Agrega productos para armar la cotización.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {items.map((item) => (
                <ItemCotizacionRow
                  key={item.id}
                  item={item}
                  onEliminar={eliminar}
                  onActualizarCantidad={actualizarCantidad}
                  onEditarPrecio={editarPrecio}
                />
              ))}
            </div>
          )}
        </div>

        {/* Acciones de Cotización */}
        <div className="p-4 border-t border-white/[0.08] bg-[#0A0A10] flex flex-col sm:flex-row items-center justify-end gap-3 shrink-0">
          <button
            onClick={handleConvertirApartado}
            disabled={creandoApartado || items.length === 0 || !clienteId}
            title={
              !clienteId
                ? "Selecciona un cliente registrado para apartar mercancía"
                : undefined
            }
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 bg-white hover:bg-slate-100 text-[#08080C] text-sm font-bold rounded-xl transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {creandoApartado ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Package className="w-4 h-4" />
            )}
            {creandoApartado ? "Apartando..." : "Convertir a Apartado"}
          </button>
          <button
            onClick={handleGuardarYGenerar}
            disabled={guardandoEnSistema || generandoPdf || items.length === 0}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white border border-violet-400/30 text-sm font-bold rounded-xl transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {guardandoEnSistema || generandoPdf ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileDown className="w-4 h-4" />
            )}
            {guardandoEnSistema || generandoPdf
              ? "Procesando..."
              : "Guardar y Exportar"}
          </button>
        </div>
      </div>

      <HistorialCotizacionesModal
        open={historialOpen}
        onClose={() => setHistorialOpen(false)}
      />
    </div>
  );
}
