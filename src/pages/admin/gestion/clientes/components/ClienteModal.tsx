import { useState, useEffect } from "react";
import { Check, UserPlus, Loader2 } from "lucide-react";
import { notify } from "../../../../../utils/sileo";
import { api, Cliente, ClienteInput } from "../../../../../api/tauri";
import { Modal } from "../../../../../components/ui/Modal";

const formatPhoneInput = (val: string) => {
  const cleaned = val.replace(/\D/g, "").slice(0, 10);
  if (cleaned.length === 0) return "";
  if (cleaned.length <= 3) return cleaned;
  if (cleaned.length <= 6) return `${cleaned.slice(0, 3)} ${cleaned.slice(3)}`;
  return `${cleaned.slice(0, 3)} ${cleaned.slice(3, 6)} ${cleaned.slice(6)}`;
};

interface ClienteModalProps {
  open: boolean;
  onClose: () => void;
  clienteEditando: Cliente | null;
  onSuccess: () => void;
}

export function ClienteModal({ open, onClose, clienteEditando, onSuccess }: ClienteModalProps) {
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [correo, setCorreo] = useState("");
  const [direccion, setDireccion] = useState("");
  const [rfc, setRfc] = useState("");
  const [notas, setNotas] = useState("");
  const [guardando, setGuardando] = useState(false);

  // Rellenar campos cuando se edita
  useEffect(() => {
    if (clienteEditando) {
      setNombre(clienteEditando.nombre);
      setTelefono(formatPhoneInput(clienteEditando.telefono ?? ""));
      setCorreo(clienteEditando.email ?? "");
      setDireccion(clienteEditando.direccion ?? "");
      setRfc(clienteEditando.rfc ?? "");
      setNotas(clienteEditando.notas ?? "");
    } else {
      setNombre(""); setTelefono(""); setCorreo("");
      setDireccion(""); setRfc(""); setNotas("");
    }
  }, [clienteEditando, open]);

  const handleClose = () => {
    setNombre(""); setTelefono(""); setCorreo("");
    setDireccion(""); setRfc(""); setNotas("");
    onClose();
  };

  const handleGuardar = async () => {
    if (guardando) return;
    if (!nombre.trim()) {
      notify.warning({ title: "Campo requerido", description: "El nombre del cliente no puede estar vacío.", duration: 4000 });
      return;
    }
    if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
      notify.warning({ title: "Correo inválido", description: "Por favor ingresa un correo electrónico válido.", duration: 4000 });
      return;
    }

    setGuardando(true);
    try {
      const input: ClienteInput = {
        id: clienteEditando?.id,
        nombre: nombre.trim(),
        telefono: telefono.trim() || undefined,
        email: correo.trim() || undefined,
        direccion: direccion.trim() || undefined,
        rfc: rfc.trim() || undefined,
        notas: notas.trim() || undefined,
      };

      const res = await api.guardarCliente(input);
      if (res.success) {
        notify.success({
          title: clienteEditando ? "Cliente actualizado" : "Cliente registrado",
          description: clienteEditando
            ? `Los datos de "${nombre}" han sido actualizados.`
            : `"${nombre}" fue agregado al directorio.`,
          duration: 5000,
        });
        onSuccess();
      } else {
        notify.error({ title: "Error al guardar", description: res.message, duration: 6000 });
      }
    } catch {
      notify.error({ title: "Error al guardar", description: "No se pudo guardar el cliente. Intenta de nuevo.", duration: 6000 });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="lg"
      title={clienteEditando ? "Editar Cliente" : "Nuevo Cliente"}
      subtitle={
        clienteEditando
          ? `Actualizando datos de ${clienteEditando.nombre}`
          : "Registra un nuevo contacto en el directorio"
      }
      icon={
        <div className="w-10 h-10 rounded-xl bg-violet-500/12 border border-violet-500/25 flex items-center justify-center">
          <UserPlus className="w-5 h-5 text-violet-300" />
        </div>
      }
      footer={
        <>
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 rounded-xl bg-[#14141E] hover:bg-white/[0.08] border border-white/12 text-slate-200 text-sm font-semibold transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="clienteForm"
            disabled={guardando}
            className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white border border-violet-400/30 text-sm font-bold flex items-center gap-2 transition-colors disabled:opacity-50"
          >
            {guardando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            {guardando ? "Guardando..." : "Guardar"}
          </button>
        </>
      }
    >
      <form
        id="clienteForm"
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          handleGuardar();
        }}
      >
        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">
            Nombre <span className="text-rose-400">*</span>
          </label>
          <input
            type="text"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className="w-full glass-input rounded-xl px-3.5 py-2.5 text-sm"
            placeholder="Ej. Juan Pérez"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">Teléfono</label>
            <input
              type="text"
              value={telefono}
              onChange={(e) => setTelefono(formatPhoneInput(e.target.value))}
              className="w-full glass-input rounded-xl px-3.5 py-2.5 text-sm font-mono"
              placeholder="Ej. 244 110 2030"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">RFC</label>
            <input
              type="text"
              value={rfc}
              onChange={(e) => setRfc(e.target.value.toUpperCase())}
              className="w-full glass-input rounded-xl px-3.5 py-2.5 text-sm font-mono uppercase"
              placeholder="Opcional"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">Correo Electrónico</label>
          <input
            type="email"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            className="w-full glass-input rounded-xl px-3.5 py-2.5 text-sm"
            placeholder="ejemplo@correo.com"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">Dirección</label>
          <input
            type="text"
            value={direccion}
            onChange={(e) => setDireccion(e.target.value)}
            className="w-full glass-input rounded-xl px-3.5 py-2.5 text-sm"
            placeholder="Opcional"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">Notas</label>
          <textarea
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            className="w-full glass-input rounded-xl px-3.5 py-2.5 text-sm resize-none h-20"
            placeholder="Información adicional del cliente..."
          />
        </div>
      </form>
    </Modal>
  );
}
