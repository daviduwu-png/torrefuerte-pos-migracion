import { api } from "../api/tauri";
import logoTorre from "../assets/torre.png";

/**
 * Obtiene el logotipo en Base64 para usar en reportes PDF.
 * Primero intenta cargar el logotipo personalizado desde la configuración (SQLite).
 * Si no existe, usa el logotipo por defecto empaquetado en assets.
 */
export async function getPdfLogoBase64(): Promise<string | null> {
  // 1. Intentar cargar logo personalizado desde la base de datos
  try {
    const res = await api.obtenerConfiguracion();
    if (res.success && res.data && res.data.sistema_logo) {
      return res.data.sistema_logo; // Ya está en formato Base64 DataURI (e.g. data:image/png;base64,...)
    }
  } catch (e) {
    console.warn("Error al cargar logo de configuración:", e);
  }

  // 2. Fallback: usar el logo por defecto empaquetado en assets
  try {
    const response = await fetch(logoTorre);
    const blob = await response.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.readAsDataURL(blob);
    });
  } catch (e) {
    console.warn("No se pudo cargar el logo por defecto:", e);
    return null;
  }
}
