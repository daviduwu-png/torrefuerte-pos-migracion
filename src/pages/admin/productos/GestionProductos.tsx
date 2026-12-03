import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  useProductos,
  useProductosFiltros,
  ProductosSidebar,
  ProductosToolbar,
  ProductosTable,
  ProductoModal,
  EMPTY_FORM,
} from "./index";
import { Producto, ProductoInput } from "./types";

interface GestionProductosProps {
  onDataMutated?: () => void;
  refreshTrigger?: number;
}

export default function GestionProductos({
  onDataMutated,
  refreshTrigger = 0,
}: GestionProductosProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialStockBajo = searchParams.get("stock") === "bajo";
  const {
    productos,
    categorias,
    marcas,
    proveedores,
    loading,
    cargarDatos,
    handleSave,
    handleDelete,
    saving,
  } = useProductos();

  const {
    busqueda,
    setBusqueda,
    filtrosMarcas,
    filtrosProveedores,
    soloStockBajo,
    toggleStockBajo,
    busquedaMarca,
    setBusquedaMarca,
    busquedaProveedor,
    setBusquedaProveedor,
    toggleMarca,
    toggleProveedor,
    limpiarFiltros,
    hayFiltrosActivos,
    currentPage,
    goToPage,
    totalPages,
    filteredProductos,
    currentProductos,
  } = useProductosFiltros(productos, initialStockBajo);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [productoEditando, setProductoEditando] = useState<Producto | null>(null);
  const [formData, setFormData] = useState<ProductoInput>(EMPTY_FORM);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  // Recargar si Facturables aplicó cambios para evitar sobrescribir estado viejo
  useEffect(() => {
    if (refreshTrigger > 0) {
      cargarDatos();
    }
  }, [refreshTrigger, cargarDatos]);

  const handleLimpiarTodo = () => {
    limpiarFiltros();
    if (searchParams.has("stock")) {
      const next = new URLSearchParams(searchParams);
      next.delete("stock");
      setSearchParams(next, { replace: true });
    }
  };

  const handleSaveWithSync: typeof handleSave = async (
    e,
    data,
    editando,
    customMarca,
    nuevaMarca,
    customProveedor,
    nuevoProveedor,
    onSuccess,
  ) => {
    await handleSave(
      e,
      data,
      editando,
      customMarca,
      nuevaMarca,
      customProveedor,
      nuevoProveedor,
      () => {
        onSuccess();
        onDataMutated?.();
      },
    );
  };

  const handleDeleteWithSync = async (id: number) => {
    await handleDelete(id);
    onDataMutated?.();
  };

  const openEditModal = (producto: Producto) => {
    setProductoEditando(producto);
    setFormData({
      id: producto.id,
      codigo_barras: producto.codigo_barras,
      codigo_interno: producto.codigo_interno,
      nombre: producto.nombre,
      descripcion: producto.descripcion,
      marca: producto.marca,
      proveedor: producto.proveedor,
      tipo_medida: producto.tipo_medida,
      categoria_id: producto.categoria_id,
      precio_compra: producto.precio_compra,
      precio_venta: producto.precio_venta,
      precio_mayoreo: producto.precio_mayoreo,
      precio_distribuidor: producto.precio_distribuidor,
      facturable: producto.facturable,
      stock: producto.stock,
      precio_compra_incluye_iva: producto.precio_compra_incluye_iva,
    });
    setModalOpen(true);
  };

  const openNewModal = () => {
    setProductoEditando(null);
    setFormData(EMPTY_FORM);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setProductoEditando(null);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex flex-col lg:flex-row gap-3 lg:gap-4 flex-1 min-h-0">
        <ProductosSidebar
          marcas={marcas}
          proveedores={proveedores}
          filtrosMarcas={filtrosMarcas}
          filtrosProveedores={filtrosProveedores}
          soloStockBajo={soloStockBajo}
          busquedaMarca={busquedaMarca}
          busquedaProveedor={busquedaProveedor}
          onBusquedaMarcaChange={setBusquedaMarca}
          onBusquedaProveedorChange={setBusquedaProveedor}
          onToggleMarca={toggleMarca}
          onToggleProveedor={toggleProveedor}
          onToggleStockBajo={toggleStockBajo}
          onLimpiarFiltros={handleLimpiarTodo}
        />

        <div className="flex-1 bg-[#0E0E15] rounded-2xl border border-white/[0.08] flex flex-col min-w-0 min-h-0 overflow-hidden">
          <ProductosToolbar
            busqueda={busqueda}
            totalFiltrados={filteredProductos.length}
            onBusquedaChange={setBusqueda}
            onNuevoProducto={openNewModal}
          />
          <ProductosTable
            productos={currentProductos}
            loading={loading}
            currentPage={currentPage}
            totalPages={totalPages}
            hayFiltros={hayFiltrosActivos}
            onLimpiarFiltros={handleLimpiarTodo}
            onGoToPage={goToPage}
            onEdit={openEditModal}
            onDelete={handleDeleteWithSync}
          />
        </div>
      </div>

      <ProductoModal
        open={modalOpen}
        productoEditando={productoEditando}
        formData={formData}
        saving={saving}
        categorias={categorias}
        marcas={marcas}
        proveedores={proveedores}
        onClose={closeModal}
        onFormChange={setFormData}
        onSave={handleSaveWithSync}
      />
    </div>
  );
}
