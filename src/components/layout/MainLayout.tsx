import { useState, useEffect, Suspense } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import Footer from "./Footer";
import { formatFecha } from "../../utils/dateFormat";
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
  Menu,
  Loader2,
} from "lucide-react";

interface MainLayoutProps {
  userType: "admin" | "vendedor";
}

const getPageInfo = (pathname: string) => {
  if (pathname.includes("/admin/dashboard"))
    return {
      title: "Dashboard",
      subtitle: "Resumen General",
      icon: LayoutDashboard,
    };
  if (pathname.includes("/admin/productos"))
    return {
      title: "Productos",
      subtitle: "Catálogo e Inventario",
      icon: Package,
    };
  if (pathname.includes("/admin/ventas"))
    return {
      title: "Ventas",
      subtitle: "Historial de Tickets",
      icon: Receipt,
    };
  if (pathname.includes("/admin/devoluciones"))
    return {
      title: "Devoluciones",
      subtitle: "Gestión de Retornos",
      icon: RotateCcw,
    };
  if (pathname.includes("/admin/importar-productos"))
    return {
      title: "Importar",
      subtitle: "Carga Masiva Excel",
      icon: Upload,
    };
  if (pathname.includes("/admin/reportes"))
    return {
      title: "Reportes",
      subtitle: "Análisis Financiero",
      icon: BarChart3,
    };
  if (pathname.includes("/admin/base-datos"))
    return {
      title: "Base de Datos",
      subtitle: "Respaldos y Nube",
      icon: Database,
    };
  if (pathname.includes("/admin/etiquetas"))
    return {
      title: "Etiquetas",
      subtitle: "Códigos de Barras",
      icon: Tag,
    };
  if (pathname.includes("/admin/gestion"))
    return {
      title: "Gestión",
      subtitle: "Clientes y Cotizaciones",
      icon: Users,
    };
  if (pathname.includes("/admin/pedidos"))
    return {
      title: "Pedidos",
      subtitle: "Órdenes a Proveedor",
      icon: Truck,
    };
  if (pathname.includes("/admin/configuracion"))
    return {
      title: "Configuración",
      subtitle: "Ajustes del Sistema",
      icon: Settings,
    };

  if (pathname.includes("/vendedor/dashboard"))
    return {
      title: "Punto de Venta",
      subtitle: "Caja Principal",
      icon: Monitor,
    };
  if (pathname.includes("/vendedor/verificar-precios"))
    return {
      title: "Verificador",
      subtitle: "Consulta de Precios",
      icon: Search,
    };
  if (pathname.includes("/vendedor/corte-caja"))
    return {
      title: "Corte de Caja",
      subtitle: "Cierre de Turno",
      icon: Wallet,
    };

  return {
    title: "TorreFuerte",
    subtitle: "POS Profesional",
    icon: Store,
  };
};

function DateTimeDisplay() {
  const [now, setNow] = useState(() => new Date());

  // Solo muestra hora y minuto: actualizar únicamente al cambiar el minuto (evita 60 re-renders/min)
  useEffect(() => {
    let intervalId: ReturnType<typeof setInterval> | null = null;
    const msUntilNextMinute =
      (60 - new Date().getSeconds()) * 1000 - new Date().getMilliseconds() + 50;

    const timeoutId = setTimeout(() => {
      setNow(new Date());
      intervalId = setInterval(() => setNow(new Date()), 60_000);
    }, Math.max(250, msUntilNextMinute));

    return () => {
      clearTimeout(timeoutId);
      if (intervalId) clearInterval(intervalId);
    };
  }, []);

  const hora = now.toLocaleTimeString("es-MX", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  return (
    <div className="rounded-xl bg-[#0A0A10] border border-white/[0.08] px-3 py-1.5 sm:px-3.5 sm:py-2 flex items-center gap-2.5 shrink-0">
      <span className="w-1.5 h-1.5 rounded-full bg-violet-400 shrink-0" />
      <p className="hidden lg:block font-semibold text-slate-300 uppercase tracking-wider text-[11px]">
        {formatFecha(now)}
      </p>
      <div className="hidden lg:block w-px h-3.5 bg-white/10" />
      <p className="font-bold text-white font-mono tabular-nums text-[11px] sm:text-xs tracking-wider">
        {hora}
      </p>
    </div>
  );
}

export default function MainLayout({ userType }: MainLayoutProps) {
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { title, subtitle, icon: Icon } = getPageInfo(location.pathname);

  const isVendedor = userType === "vendedor";

  return (
    <div className="flex h-screen overflow-hidden bg-[#07070B]">
      {/* Sidebar (Desktop Rail + Mobile Drawer) */}
      <Sidebar
        userType={userType}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 relative h-full overflow-hidden">
        <header
          className={`w-full pt-2.5 pb-1.5 relative z-20 shrink-0 ${
            isVendedor ? "px-2.5 sm:px-3.5 lg:px-4" : "px-3 sm:px-4 lg:px-6"
          }`}
        >
          <div className="w-full px-3 sm:px-4 py-2 rounded-2xl flex items-center justify-between gap-2.5 bg-[#0E0E15] border border-white/[0.08] min-w-0">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              {/* Botón Menú Móvil */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Abrir menú"
                className="md:hidden p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-white shrink-0"
              >
                <Menu className="w-4 h-4" />
              </button>

              <div className="p-2 rounded-xl bg-violet-500/15 border border-violet-500/30 shrink-0">
                <Icon className="w-4 h-4 text-violet-300" />
              </div>

              <div className="hidden sm:flex flex-col min-w-0 shrink-0 mr-1">
                <span className="text-xs sm:text-sm font-bold text-white tracking-tight leading-tight whitespace-nowrap">
                  {title}
                </span>
                <span className="hidden xl:block text-[10px] font-medium text-slate-400 leading-tight whitespace-nowrap">
                  {subtitle}
                </span>
              </div>

              <div
                id="header-actions-portal"
                className="flex items-center gap-2 min-w-0 overflow-x-auto no-scrollbar py-0.5"
              />
            </div>

            <DateTimeDisplay />
          </div>
        </header>

        {/* Page Content */}
        <main
          className={`flex-1 overflow-y-auto custom-scrollbar flex flex-col min-h-0 ${
            isVendedor
              ? "px-2.5 sm:px-3.5 lg:px-4 py-2"
              : "px-3 sm:px-4 lg:px-6 py-3 sm:py-4"
          }`}
        >
          <Suspense
            fallback={
              <div className="flex-1 flex items-center justify-center p-8 text-slate-400">
                <div className="flex items-center gap-2.5 text-sm font-medium">
                  <Loader2 className="w-5 h-5 text-violet-400 animate-spin" />
                  <span>Cargando módulo...</span>
                </div>
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>

        {/* Footer */}
        <Footer />
      </div>
    </div>
  );
}
