import { CotizacionesListaModal } from "./CotizacionesListaModal";

interface Props {
  open: boolean;
  onClose: () => void;
}

export function HistorialCotizacionesModal({ open, onClose }: Props) {
  return <CotizacionesListaModal open={open} onClose={onClose} />;
}
