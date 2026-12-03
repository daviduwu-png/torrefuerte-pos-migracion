import { useState } from "react";
import { Search, Edit, Trash2, UserPlus, Loader2, Users, FileText, X } from "lucide-react";
import { ClienteModal } from "./components/ClienteModal";
import { CotizacionesClienteModal } from "./components/CotizacionesClienteModal";
import { useClientes } from "./hooks/useClientes";
import { Cliente } from "../../../../api/tauri";
import { api } from "../../../../api/tauri";
import { notify } from "../../../../utils/sileo";

const formatPhoneDisplay = (phone: string | null | undefined) => {
  if (!phone) return "—";
  const cleaned = phone.replace(/\D/g, "");
  if (cleaned.length === 10) {
    return `${cleaned.slice(0, 3)} ${cleaned.slice(3, 6)} ${cleaned.slice(6)}`;
  }
  return phone;
};
export default function DirectorioClientes() {
  const { clientes, loading, busqueda, setBusqueda, recargar } = useClientes();
  const [modalOpen, setModalOpen] = useState(false);
  const [clienteEditando, setClienteEditando] = useState<Cliente | null>(null);
  const [modalCotizacionesOpen, setModalCotizacionesOpen] = useState(false);
  const [clienteCotizaciones, setClienteCotizaciones] = useState<Cliente | null>(null);

  const handleOpenNuevo = () => {
    setClienteEditando(null);
    setModalOpen(true);
  };

  const handleOpenEditar = (cliente: Cliente) => {
    setClienteEditando(cliente);
    setModalOpen(true);
  };

  const handleOpenCotizaciones = (cliente: Cliente) => {
    setClienteCotizaciones(cliente);
    setModalCotizacionesOpen(true);
  };

  const handleEliminar = (cliente: Cliente) => {
    notify.warning({
      title: `¿Eliminar a "${cliente.nombre}"?`,
      description: "Esta acción removerá al cliente del directorio y no se puede deshacer.",
      button: {
        title: "Sí, eliminar",
        onClick: async () => {
          try {
            const res = await api.eliminarCliente(cliente.id);
            if (res.success) {
              notify.success({
                title: "Cliente eliminado",
                description: `"${cliente.nombre}" fue removido del directorio.`,
                duration: 4000,
              });
              recargar();
            } else {
              notify.error({ title: "Error", description: res.message, duration: 5000 });
            }
          } catch {
            notify.error({
              title: "Error",
              description: "No se pudo eliminar el cliente.",
              duration: 5000,
            });
          }
        },
      },
    });
  };

  return (
    <div className="flex flex-col lg:flex-row gap-4 lg:gap-6 lg:h-full min-h-0 flex-1">
      {/* Sidebar (Left) */}
      <div className="bg-[#0E0E15] border border-white/[0.08] rounded-2xl shrink-0 w-full lg:w-72 xl:w-80 flex flex-col relative z-20">
        <div className="p-4 sm:p-5 flex flex-col gap-5 lg:h-full overflow-y-auto custom-scrollbar min-h-0">

          <div>
            <h3 className="text-[10px] font-bold text-slate-400 uppercase mb-2.5 tracking-widest flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-violet-400" />
              Búsqueda y Filtros
            </h3>
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por nombre, teléfono..."
                className="w-full pl-9 pr-8 py-2.5 glass-input rounded-xl text-sm"
              />
              {busqueda && (
                <button
                  type="button"
                  onClick={() => setBusqueda("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white transition-colors"
                  aria-label="Limpiar búsqueda"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="lg:mt-auto pt-4 border-t border-white/[0.08] flex flex-col gap-3">
            <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#0A0A10] border border-white/[0.08] rounded-xl">
              <span className="text-xs font-semibold text-slate-400">Total de Clientes</span>
              <span className="text-sm font-bold text-white font-mono">{clientes.length}</span>
            </div>
            <button
              onClick={handleOpenNuevo}
              className="w-full px-4 py-2.5 bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white border border-violet-400/30 text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4 h-4" />
              Nuevo Cliente
            </button>
          </div>
        </div>
      </div>

      {/* Tabla principal */}
      <div className="bg-[#0E0E15] border border-white/[0.08] rounded-2xl overflow-hidden flex-1 flex flex-col min-h-[360px] lg:min-h-0 relative z-10">
        <div className="flex-1 overflow-auto custom-scrollbar relative">
          {loading ? (
            <div className="h-full flex items-center justify-center py-20">
              <Loader2 className="w-6 h-6 text-violet-400 animate-spin" />
            </div>
          ) : clientes.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center gap-3 py-20 text-slate-500">
              <Users className="w-10 h-10 opacity-30" />
              <p className="text-sm">
                {busqueda
                  ? `Sin resultados para "${busqueda}"`
                  : "No hay clientes registrados aún."}
              </p>
            </div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-400 uppercase bg-[#0A0A10] border-b border-white/[0.08] sticky top-0 z-10">
                <tr>
                  <th className="px-4 py-3.5 font-semibold">Cliente</th>
                  <th className="px-4 py-3.5 font-semibold whitespace-nowrap">Teléfono</th>
                  <th className="px-4 py-3.5 font-semibold">Correo</th>
                  <th className="px-4 py-3.5 font-semibold text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {clientes.map((cliente) => (
                  <tr
                    key={cliente.id}
                    className="hover:bg-white/[0.04] transition-colors group"
                  >
                    <td className="px-4 py-3">
                      <div className="flex flex-col">
                        <span className="font-semibold text-slate-100">{cliente.nombre}</span>
                        <span className="text-xs text-slate-500 font-mono mt-0.5">
                          #CL-{String(cliente.id).padStart(3, "0")}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-300 whitespace-nowrap font-mono text-xs sm:text-sm">
                      {formatPhoneDisplay(cliente.telefono)}
                    </td>
                    <td className="px-4 py-3 text-slate-400">{cliente.email || "—"}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenCotizaciones(cliente)}
                          className="p-1.5 text-slate-300 hover:text-violet-300 bg-[#14141E] hover:bg-violet-500/15 border border-white/10 hover:border-violet-500/30 rounded-lg transition-colors"
                          title="Ver Cotizaciones"
                        >
                          <FileText className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEditar(cliente)}
                          className="p-1.5 text-slate-300 hover:text-white bg-[#14141E] hover:bg-white/[0.08] border border-white/10 rounded-lg transition-colors"
                          title="Editar"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEliminar(cliente)}
                          className="p-1.5 text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 rounded-lg transition-colors"
                          title="Eliminar"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <ClienteModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        clienteEditando={clienteEditando}
        onSuccess={() => { setModalOpen(false); recargar(); }}
      />
      
      <CotizacionesClienteModal
        open={modalCotizacionesOpen}
        onClose={() => setModalCotizacionesOpen(false)}
        cliente={clienteCotizaciones}
      />
    </div>
  );
}
