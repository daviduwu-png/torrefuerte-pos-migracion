import { useState, useEffect } from "react";
import { Plus, Edit2, Trash2, Save, RefreshCw, UserCog } from "lucide-react";
import { api, Usuario, UsuarioInput } from "../../../api/tauri";
import { notify } from "../../../utils/sileo";
import { Select } from "../../../components/ui/Select";
import { Modal } from "../../../components/ui/Modal";

export function UsuariosConfig() {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  // Form state
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rol, setRol] = useState("normal");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    cargarUsuarios();
  }, []);

  async function cargarUsuarios() {
    setLoading(true);
    try {
      const res = await api.listarUsuarios();
      if (res.success && res.data) {
        setUsuarios(res.data);
      } else {
        notify.error({ title: "Error", description: res.message });
      }
    } catch (error) {
      console.error("Error al cargar usuarios", error);
      notify.error({
        title: "Error",
        description: "No se pudieron cargar los usuarios.",
      });
    } finally {
      setLoading(false);
    }
  }

  const handleOpenNew = () => {
    setEditingId(null);
    setNombre("");
    setEmail("");
    setPassword("");
    setRol("normal");
    setShowModal(true);
  };

  const handleOpenEdit = (u: Usuario) => {
    setEditingId(u.id);
    setNombre(u.nombre);
    setEmail(u.email);
    setPassword("");
    setRol(u.rol);
    setShowModal(true);
  };

  const handleDelete = (id: number) => {
    notify.warning({
      title: "Eliminar Usuario",
      description: "¿Estás seguro de que deseas eliminar este usuario? Esta acción no se puede deshacer.",
      button: {
        title: "Sí, eliminar",
        onClick: async () => {
          try {
            const res = await api.eliminarUsuario(id);
            if (res.success) {
              notify.success({
                title: "Eliminado",
                description: "Usuario eliminado correctamente.",
              });
              cargarUsuarios();
            } else {
              notify.error({ title: "Error", description: res.message });
            }
          } catch (error) {
            notify.error({
              title: "Error",
              description: "No se pudo eliminar el usuario.",
            });
          }
        },
      },
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const payload: UsuarioInput = {
        id: editingId || undefined,
        nombre: nombre.trim(),
        email: email.trim().toLowerCase(),
        rol,
      };

      if (password) {
        payload.password = password;
      }

      const res = await api.guardarUsuario(payload);

      if (res.success) {
        notify.success({
          title: "Guardado",
          description: "Usuario guardado correctamente.",
        });
        setShowModal(false);
        cargarUsuarios();
      } else {
        notify.error({ title: "Error", description: res.message });
      }
    } catch (error) {
      notify.error({
        title: "Error",
        description: "Ocurrió un error al guardar el usuario.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-[#0E0E15] rounded-xl border border-white/[0.08] p-6 flex flex-col gap-6 h-full min-h-0">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400 max-w-md">
              Gestiona los accesos y perfiles de los vendedores
            </p>
        <button
          onClick={handleOpenNew}
          className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-500 border border-violet-400/30 text-white text-sm font-medium rounded-lg transition-colors"
        >
          <Plus size={16} />
          Nuevo Usuario
        </button>
      </div>

      <div className="overflow-x-auto overflow-y-auto custom-scrollbar flex-1 min-h-0 border border-white/[0.08] rounded-lg">
        <table className="w-full text-sm text-left">
          <thead className="text-xs text-slate-400 uppercase bg-[#14141E] border-y border-white/[0.08]">
            <tr>
              <th className="px-4 py-3 font-medium">Nombre</th>
              <th className="px-4 py-3 font-medium">Email / Usuario</th>
              <th className="px-4 py-3 font-medium">Rol</th>
              <th className="px-4 py-3 font-medium text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-8 text-center text-slate-500"
                >
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-violet-300" />
                  Cargando usuarios...
                </td>
              </tr>
            ) : usuarios.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-8 text-center text-slate-500"
                >
                  No hay usuarios registrados.
                </td>
              </tr>
            ) : (
              usuarios.map((u) => (
                <tr
                  key={u.id}
                  className="border-b border-white/[0.08] hover:bg-[#14141E]/20 transition-colors"
                >
                  <td className="px-4 py-3 font-medium text-slate-200">
                    {u.nombre}
                  </td>
                  <td className="px-4 py-3 text-slate-400">{u.email}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${
                        u.rol === "admin"
                          ? "bg-violet-500/15 border-violet-500/30 text-violet-200"
                          : "bg-white/[0.06] border-white/10 text-slate-300"
                      }`}
                    >
                      {u.rol}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(u)}
                        className="p-1.5 text-slate-300 hover:text-violet-300 bg-[#14141E] hover:bg-violet-500/15 border border-white/10 hover:border-violet-500/30 rounded-lg transition-colors"
                        title="Editar"
                      >
                        <Edit2 size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(u.id)}
                        className="p-1.5 text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 rounded-lg transition-colors"
                        title="Eliminar"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal
        open={showModal}
        onClose={() => setShowModal(false)}
        size="md"
        title={editingId ? "Editar Usuario" : "Nuevo Usuario"}
        subtitle={
          editingId
            ? "Actualiza los datos y permisos de acceso"
            : "Crea una cuenta para acceder al punto de venta"
        }
        icon={
          <div className="w-10 h-10 rounded-xl bg-violet-500/12 border border-violet-500/25 flex items-center justify-center">
            <UserCog className="w-5 h-5 text-violet-300" />
          </div>
        }
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="px-4 py-2 rounded-xl bg-[#14141E] hover:bg-white/[0.08] border border-white/12 text-slate-200 text-sm font-semibold transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="usuarioForm"
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2 bg-violet-600 hover:bg-violet-500 active:bg-violet-700 border border-violet-400/30 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition-colors"
            >
              {saving ? (
                <RefreshCw size={16} className="animate-spin" />
              ) : (
                <Save size={16} />
              )}
              Guardar
            </button>
          </>
        }
      >
        <form id="usuarioForm" onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">
              Nombre
            </label>
            <input
              type="text"
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="w-full glass-input rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">
              Email / Usuario
            </label>
            <input
              type="text"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value.toLowerCase())}
              className="w-full glass-input rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">
              Contraseña{" "}
              {editingId && (
                <span className="text-slate-500 font-normal">
                  (Dejar en blanco para no cambiar)
                </span>
              )}
            </label>
            <input
              type="password"
              required={!editingId}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full glass-input rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5 flex items-center justify-between gap-2">
              <span>Rol</span>
              {editingId && usuarios.find((u) => u.id === editingId)?.rol === "admin" && (
                <span className="text-amber-300 font-medium text-[10px] bg-amber-500/12 border border-amber-500/25 px-2 py-0.5 rounded-md">
                  No se puede cambiar el rol de un Administrador
                </span>
              )}
            </label>
            <Select
              value={rol}
              onChange={(val) => setRol(val)}
              disabled={editingId ? usuarios.find((u) => u.id === editingId)?.rol === "admin" : false}
              options={[
                { value: "normal", label: "Vendedor (Normal)" },
                { value: "admin", label: "Administrador" },
              ]}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
