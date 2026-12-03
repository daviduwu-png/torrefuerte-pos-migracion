import { useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  RotateCcw,
  Upload,
  BarChart3,
  Wallet,
  User,
  LogOut,
  Database,
  ShoppingBag,
  Receipt,
  Tag,
  Users,
  Truck,
  Settings,
  KeyRound,
  Loader2,
  X,
  Eye,
  EyeOff,
} from "lucide-react";
import torreLogo from "../../assets/torre.png";
import { api } from "../../api/tauri";
import { notify } from "../../utils/sileo";
import { globalPendingState } from "../../utils/pendingState";
import { usePrecioCompraVisibility } from "../../pages/vendedor/dashboard/hooks/usePrecioCompraVisibility";

interface NavItem {
  path: string;
  label: string;
  icon: React.ElementType;
}

interface SidebarProps {
  userType: "admin" | "vendedor";
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

const adminNavItems: NavItem[] = [
  { path: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { path: "/admin/productos", label: "Productos", icon: ShoppingBag },
  {
    path: "/admin/importar-productos",
    label: "Importar Productos",
    icon: Upload,
  },
  { path: "/admin/devoluciones", label: "Devoluciones", icon: RotateCcw },
  { path: "/admin/ventas", label: "Ventas / Tickets", icon: Receipt },
  { path: "/admin/reportes", label: "Reportes", icon: BarChart3 },
  { path: "/admin/base-datos", label: "Base de Datos", icon: Database },
  { path: "/admin/etiquetas", label: "Etiquetas", icon: Tag },
  { path: "/admin/gestion", label: "Gestión", icon: Users },
  { path: "/admin/pedidos", label: "Pedidos", icon: Truck },
  { path: "/admin/configuracion", label: "Configuración", icon: Settings },
];

const vendedorNavItems: NavItem[] = [
  {
    path: "/vendedor/dashboard",
    label: "Punto de Venta",
    icon: LayoutDashboard,
  },
  { path: "/vendedor/corte-caja", label: "Corte de Caja", icon: Wallet },
];

export default function Sidebar({
  userType,
  mobileOpen = false,
  onCloseMobile,
}: SidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const navItems = userType === "admin" ? adminNavItems : vendedorNavItems;
  const [abriendoCaja, setAbriendoCaja] = useState(false);
  const { mostrarPrecioCompra, toggleMostrarPrecioCompra } =
    usePrecioCompraVisibility();

  const handleLogout = () => {
    onCloseMobile?.();
    navigate("/");
  };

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
          description: res.message || "Verifica la conexión con la impresora.",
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

  const handleNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    targetPath: string,
  ) => {
    if (
      globalPendingState.count > 0 &&
      location.pathname === "/admin/productos" &&
      targetPath !== "/admin/productos"
    ) {
      e.preventDefault();
      const notifId = notify.warning({
        title: "¿Salir sin guardar?",
        description: `Tienes ${globalPendingState.count} cambio(s) sin aplicar. Haz clic abajo para descartarlos y salir.`,
        duration: 15000,
        button: {
          title: "Descartar y salir",
          onClick: () => {
            notify.dismiss(notifId);
            globalPendingState.discard();
            onCloseMobile?.();
            navigate(targetPath);
          },
        },
      });
      return;
    }
    onCloseMobile?.();
  };

  return (
    <>
      {/* Backdrop Móvil */}
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-black/75 md:hidden"
        />
      )}

      {/* Cajón Lateral Móvil (< md) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#09090F] border-r border-white/10 flex flex-col md:hidden transition-transform duration-200 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="px-4 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl border border-white/10 bg-[#12121B] p-1 flex items-center justify-center">
              <img
                src={torreLogo}
                alt="TorreFuerte"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <p className="text-sm font-bold text-white leading-tight">
                TorreFuerte
              </p>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-violet-400">
                {userType === "admin" ? "Panel Admin" : "Punto de Venta"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Cerrar menú"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-1">
          {navItems.map((item) => {
            const IconComponent = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={(e) => handleNavClick(e, item.path)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    isActive
                      ? "bg-violet-600 text-white shadow-sm"
                      : "text-slate-400 hover:text-white hover:bg-white/[0.05]"
                  }`
                }
              >
                <IconComponent className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/[0.08] space-y-2">
          {userType === "admin" && (
            <button
              type="button"
              onClick={handleAbrirCaja}
              disabled={abriendoCaja}
              className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-violet-200 bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 disabled:opacity-50 transition-colors"
            >
              {abriendoCaja ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <KeyRound className="w-4 h-4" />
              )}
              <span>Abrir Caja Registradora</span>
            </button>
          )}
          {userType === "vendedor" && (
            <button
              type="button"
              onClick={toggleMostrarPrecioCompra}
              className={`w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                mostrarPrecioCompra
                  ? "text-violet-200 bg-violet-500/15 hover:bg-violet-500/25 border-violet-500/35"
                  : "text-slate-300 bg-white/[0.04] hover:bg-white/[0.08] border-white/10"
              }`}
            >
              {mostrarPrecioCompra ? (
                <Eye className="w-4 h-4" />
              ) : (
                <EyeOff className="w-4 h-4" />
              )}
              <span>
                {mostrarPrecioCompra
                  ? "Ocultar precio compra"
                  : "Mostrar precio compra"}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Cerrar Sesión</span>
          </button>
        </div>
      </aside>

      {/* Rail Lateral Desktop / POS (md+) */}
      <aside className="hidden md:flex w-16 lg:w-[74px] bg-[#09090F] border-r border-white/[0.08] flex-col h-screen flex-shrink-0 z-30 items-center py-3.5 gap-3 [@media(max-height:860px)]:py-2 [@media(max-height:860px)]:gap-1.5 sticky top-0 overflow-visible">
        {/* Logo */}
        <div className="w-11 h-11 [@media(max-height:860px)]:w-9 [@media(max-height:860px)]:h-9 flex items-center justify-center rounded-xl transition-colors group relative cursor-default border border-white/[0.08] bg-[#12121B] hover:border-violet-500/40 shrink-0 p-1">
          <img
            src={torreLogo}
            alt="TorreFuerte Logo"
            className="w-full h-full object-contain opacity-95 group-hover:opacity-100 transition-opacity"
          />

          <div className="absolute left-full ml-3 px-3 py-1.5 bg-[#0E0E16] text-white text-xs font-bold rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-[100] shadow-2xl border border-white/12">
            TorreFuerte <span className="text-violet-400">POS</span>
          </div>
        </div>

        {/* Navegación */}
        <nav className="w-full flex-1 overflow-y-auto overflow-x-hidden no-scrollbar space-y-1.5 [@media(max-height:860px)]:space-y-1 flex flex-col items-center px-2 py-1">
          {navItems.map((item) => {
            const IconComponent = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                title={item.label}
                onClick={(e) => handleNavClick(e, item.path)}
                className={({ isActive }) => `
                  flex items-center justify-center w-11 h-11 [@media(max-height:860px)]:w-9 [@media(max-height:860px)]:h-9 rounded-xl shrink-0
                  transition-all group relative
                  ${
                    isActive
                      ? "bg-violet-600 text-white shadow-sm border border-violet-400/30"
                      : "text-slate-400 hover:text-white hover:bg-white/[0.06] border border-transparent"
                  }
                `}
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span className="absolute -left-2 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full bg-white" />
                    )}
                    <IconComponent className="w-[18px] h-[18px] [@media(max-height:768px)]:w-4 [@media(max-height:768px)]:h-4" />
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Acciones Rápidas & Usuario */}
        <div className="flex flex-col items-center gap-2 [@media(max-height:860px)]:gap-1.5 shrink-0 pt-3 [@media(max-height:860px)]:pt-2 border-t border-white/[0.08] w-11">
          {userType === "admin" && (
            <button
              type="button"
              onClick={handleAbrirCaja}
              disabled={abriendoCaja}
              title="Abrir Caja Registradora"
              className="w-10 h-10 [@media(max-height:860px)]:w-8 [@media(max-height:860px)]:h-8 flex items-center justify-center text-amber-300 bg-amber-500/12 hover:bg-amber-500/20 border border-amber-500/30 rounded-xl transition-colors shrink-0 disabled:opacity-50"
            >
              {abriendoCaja ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <KeyRound className="w-4 h-4" />
              )}
            </button>
          )}

          {userType === "vendedor" && (
            <button
              type="button"
              onClick={toggleMostrarPrecioCompra}
              title={
                mostrarPrecioCompra
                  ? "Ocultar precio de compra"
                  : "Mostrar precio de compra"
              }
              aria-label={
                mostrarPrecioCompra
                  ? "Ocultar precio de compra"
                  : "Mostrar precio de compra"
              }
              className={`w-10 h-10 [@media(max-height:860px)]:w-8 [@media(max-height:860px)]:h-8 flex items-center justify-center rounded-xl border transition-colors shrink-0 ${
                mostrarPrecioCompra
                  ? "text-violet-200 bg-violet-500/15 hover:bg-violet-500/25 border-violet-500/35"
                  : "text-slate-400 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border-white/10"
              }`}
            >
              {mostrarPrecioCompra ? (
                <Eye className="w-4 h-4" />
              ) : (
                <EyeOff className="w-4 h-4" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleLogout}
            title="Cerrar Sesión"
            className="w-10 h-10 [@media(max-height:860px)]:w-8 [@media(max-height:860px)]:h-8 flex items-center justify-center text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>

          <div
            title={`Perfil activo: ${userType === "admin" ? "Administrador" : "Vendedor"}`}
            className="w-9 h-9 [@media(max-height:860px)]:w-8 [@media(max-height:860px)]:h-8 bg-[#14141E] rounded-full flex items-center justify-center border border-violet-500/30 cursor-default shrink-0"
          >
            <User className="w-4 h-4 text-violet-300" />
          </div>
        </div>
      </aside>
    </>
  );
}
