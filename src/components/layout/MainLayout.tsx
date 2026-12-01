import { useState, useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import Footer from "./Footer";
import { formatFecha } from "../../utils/dateFormat";
import { api } from "../../api/tauri";
import { notify } from "../../utils/sileo";
import {
  LayoutDashboard,
  Package,
  Receipt,
  RotateCcw,
  Upload,
  BarChart3,
  Database,
  Monitor,
  Search,
  Wallet,
  Store,
  Tag,
  Users,
  Truck,
  Settings,
  KeyRound,
  Loader2,
} from "lucide-react";

interface MainLayoutProps {
  userType: "admin" | "vendedor";
}

const getPageInfo = (pathname: string) => {
  // Admin Routes
  if (pathname.includes("/admin/dashboard"))
    return {
      title: "Dashboard",
      subtitle: "Resumen General",
      icon: LayoutDashboard,
      color: "blue",
    };
  if (pathname.includes("/admin/productos"))
    return {
      title: "Catálogo",
      subtitle: "Gestión de Inventario",
      icon: Package,
      color: "amber",
    };
  if (pathname.includes("/admin/ventas"))
    return {
      title: "Ventas",
      subtitle: "Historial de Tickets",
      icon: Receipt,
      color: "emerald",
    };
  if (pathname.includes("/admin/devoluciones"))
    return {
      title: "Devoluciones",
      subtitle: "Gestión de Retornos",
      icon: RotateCcw,
      color: "rose",
    };
  if (pathname.includes("/admin/importar-productos"))
    return {
      title: "Importar",
      subtitle: "Carga Masiva",
      icon: Upload,
      color: "cyan",
    };
  if (pathname.includes("/admin/reportes"))
    return {
      title: "Reportes",
      subtitle: "Análisis Financiero",
      icon: BarChart3,
      color: "indigo",
    };
  if (pathname.includes("/admin/base-datos"))
    return {
      title: "Sistema",
      subtitle: "Base de Datos",
      icon: Database,
      color: "slate",
    };
  if (pathname.includes("/admin/etiquetas"))
    return {
      title: "Etiquetas",
      subtitle: "Generación de Códigos",
      icon: Tag,
      color: "blue",
    };
  if (pathname.includes("/admin/gestion"))
    return {
      title: "Gestión",
      subtitle: "Clientes",
      icon: Users,
      color: "pink",
    };
  if (pathname.includes("/admin/pedidos"))
    return {
      title: "Pedidos",
      subtitle: "Órdenes a Proveedor",
      icon: Truck,
      color: "emerald",
    };
  if (pathname.includes("/admin/configuracion"))
    return {
      title: "Configuración",
      subtitle: "Sistema",
      icon: Settings,
      color: "slate",
    };

  // Vendedor Routes
  if (pathname.includes("/vendedor/dashboard"))
    return {
      title: "Punto de Venta",
      subtitle: "Caja Principal",
      icon: Monitor,
      color: "teal",
    };
  if (pathname.includes("/vendedor/verificar-precios"))
    return {
      title: "Verificador",
      subtitle: "Consulta de Precios",
      icon: Search,
      color: "pink",
    };
  if (pathname.includes("/vendedor/corte-caja"))
    return {
      title: "Corte",
      subtitle: "Cierre de Turno",
      icon: Wallet,
      color: "orange",
    };

  return {
    title: "TorreFuerte",
    subtitle: "POS Profesional",
    icon: Store,
    color: "amber",
  };
};

function DateTimeDisplay({ compact = false }: { compact?: boolean }) {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const tick = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(tick);
  }, []);

  const hora = now.toLocaleTimeString("es-MX", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  return (
    <div
      className={`rounded-xl bg-slate-950/50 border border-white/5 shadow-inner flex items-center gap-2.5 ${compact ? "px-4 py-2" : "px-5 py-2.5"}`}
    >
      <p
        className={`font-bold text-slate-200 uppercase tracking-wider ${compact ? "text-xs" : "text-xs tracking-[0.2em]"}`}
      >
        {formatFecha(now)}
      </p>
      <div className={`w-px bg-white/10 ${compact ? "h-3.5" : "h-4"}`} />
      <p
        className={`font-bold text-slate-300 font-mono tabular-nums ${compact ? "text-xs tracking-wider" : "text-xs tracking-widest"}`}
      >
        {hora}
      </p>
    </div>
  );
}

export default function MainLayout({ userType }: MainLayoutProps) {
  const location = useLocation();
  const { subtitle, icon: Icon, color } = getPageInfo(location.pathname);

  // Helper to get color classes safely since Tailwind doesn't support dynamic class construction fully
  // But we can map common color names if needed, or use style={{}}.
  // For safety with JIT, let's use style for colors or a map if strictness is needed.
  // Or simple class names if they are safely purged. Assuming standard colors are safe.
  // Actually, constructing `text-${color}-500` works if those classes are used elsewhere or safelisted.
  // To be safe, let's use a lookup or inline styles for the colors.
  // Or just trust JIT sees full strings? No, string interpolation hides them.
  // Let's use a small map for the dynamic parts to be safe.

  const colorMap: Record<string, { bg: string; text: string; border: string }> =
    {
      blue: {
        bg: "bg-blue-500/10",
        text: "text-blue-500",
        border: "border-blue-500/20",
      },
      amber: {
        bg: "bg-amber-500/10",
        text: "text-amber-500",
        border: "border-amber-500/20",
      },
      emerald: {
        bg: "bg-emerald-500/10",
        text: "text-emerald-500",
        border: "border-emerald-500/20",
      },
      rose: {
        bg: "bg-rose-500/10",
        text: "text-rose-500",
        border: "border-rose-500/20",
      },
      cyan: {
        bg: "bg-cyan-500/10",
        text: "text-cyan-500",
        border: "border-cyan-500/20",
      },
      violet: {
        bg: "bg-violet-500/10",
        text: "text-violet-500",
        border: "border-violet-500/20",
      },
      indigo: {
        bg: "bg-indigo-500/10",
        text: "text-indigo-500",
        border: "border-indigo-500/20",
      },
      slate: {
        bg: "bg-slate-500/10",
        text: "text-slate-500",
        border: "border-slate-500/20",
      },
      teal: {
        bg: "bg-teal-500/10",
        text: "text-teal-500",
        border: "border-teal-500/20",
      },
      pink: {
        bg: "bg-pink-500/10",
        text: "text-pink-500",
        border: "border-pink-500/20",
      },
      orange: {
        bg: "bg-orange-500/10",
        text: "text-orange-500",
        border: "border-orange-500/20",
      },
    };

  const colors = colorMap[color] || colorMap.amber;
  const isVendedor = userType === "vendedor";
  const [abriendoCaja, setAbriendoCaja] = useState(false);

  const handleAbrirCaja = async () => {
    if (abriendoCaja) return;
    setAbriendoCaja(true);
    try {
      const res = await api.abrirCajaRegistradora();
      if (res.success) {
        notify.success({
          title: "Caja abierta",
          description: "Pulso enviado a la caja registradora.",
          duration: 3000,
        });
      } else {
        notify.error({
          title: "No se pudo abrir la caja",
          description: res.message || "Verifica la conexion con la impresora.",
          duration: 5000,
        });
      }
    } catch {
      notify.error({
        title: "Error de impresora",
        description: "No se pudo comunicar con la impresora de tickets.",
        duration: 5000,
      });
    } finally {
      setAbriendoCaja(false);
    }
  };

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar - Already Glass Panel */}
      <Sidebar userType={userType} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 relative h-full overflow-hidden">
        {/* Decorative background elements for depth */}
        <div className="absolute top-0 left-0 w-full h-96 bg-blue-600/10 pointer-events-none -z-10" />
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-purple-600/10 pointer-events-none -z-10" />

        <header
          className={`w-full pt-3 pb-1.5 relative z-30 shrink-0 ${isVendedor ? "px-2.5 lg:px-4" : "px-4 lg:px-8"}`}
        >
          <div className="w-full px-4 py-3 rounded-2xl flex items-center justify-between bg-slate-900/60 border border-white/5 shadow-lg">
            <div className="flex items-center gap-3">
              <div
                className={`p-2.5 rounded-xl ${colors.bg} ${colors.border} border`}
              >
                <Icon className={`w-5 h-5 ${colors.text}`} />
              </div>
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest bg-white/5 px-2.5 py-0.5 rounded-full border border-white/5">
                  {subtitle}
                </span>
                <div
                  id="header-actions-portal"
                  className="ml-2 flex items-center"
                ></div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {!isVendedor && (
                <button
                  type="button"
                  onClick={handleAbrirCaja}
                  disabled={abriendoCaja}
                  title="Enviar pulso para abrir la caja registradora (solo Administrador)"
                  className="px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-bold flex items-center gap-2 transition-colors disabled:opacity-50"
                >
                  {abriendoCaja ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <KeyRound className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">Abrir Caja</span>
                </button>
              )}
              <DateTimeDisplay compact />
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main
          className={`flex-1 overflow-y-auto custom-scrollbar scroll-smooth flex flex-col ${
            isVendedor
              ? "min-h-0 px-2.5 lg:px-4 py-2 pb-2.5"
              : "px-4 lg:px-8 pb-4 md:pb-6 py-4 md:py-6"
          }`}
        >
          <Outlet />
        </main>

        {/* Footer */}
        <Footer />
      </div>
    </div>
  );
}
