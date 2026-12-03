import { Cliente } from "../../../../../api/tauri";
import { CotizacionesListaModal } from "../../cotizaciones/components/CotizacionesListaModal";

interface Props {
  open: boolean;
  onClose: () => void;
  cliente: Cliente | null;
}

export function CotizacionesClienteModal({ open, onClose, cliente }: Props) {
  if (!open || !cliente) return null;
  return (
    <CotizacionesListaModal
      open={open}
      onClose={onClose}
      cliente={cliente}
    />
  );
}
