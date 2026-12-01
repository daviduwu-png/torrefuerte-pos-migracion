import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  DollarSign,
  Package,
  RotateCcw,
  Users,
  TrendingUp,
  Calendar,
  LayoutGrid,
  Receipt,
  Ban,
} from "lucide-react";
import { useDashboard, StatCard, ChartCard } from "./dashboard";
import DatePicker from "../../components/ui/DatePicker";

type DashboardTab = "general" | "facturables" | "no_facturables";

const TABS: {
  id: DashboardTab;
  label: string;
  icon: typeof LayoutGrid;
  color: string;
  activeColor: string;
}[] = [
  {
    id: "general",
    label: "General",
    icon: LayoutGrid,
    color: "text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent",
    activeColor: "bg-violet-600 text-white border border-violet-400/30 shadow-sm",
  },
  {
    id: "facturables",
    label: "Facturables",
    icon: Receipt,
    color: "text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent",
    activeColor: "bg-white text-[#08080C] border border-white font-bold shadow-sm",
  },
  {
    id: "no_facturables",
    label: "No Facturables",
    icon: Ban,
    color: "text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent",
    activeColor: "bg-[#14141E] text-white border border-white/15 shadow-sm",
  },
];

function tabToFacturable(tab: DashboardTab): boolean | null {
  if (tab === "facturables") return true;
  if (tab === "no_facturables") return false;
  return null;
}

/** Devuelve la fecha de hoy en formato YYYY-MM-DD */
function hoyISO(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<DashboardTab>("general");
  const [fechaBase, setFechaBase] = useState<string>(hoyISO());
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setPortalTarget(document.getElementById("header-actions-portal"));
  }, []);

  const {
    loading,
    estadisticas,
    ventasDiarias,
    ventasSemanales,
    ventasMensuales,
    ventasAnuales,
  } = useDashboard(tabToFacturable(activeTab), fechaBase);

  const portalContent = (
    <div className="flex items-center gap-2">
      {/* Tabs de filtro */}
      <div className="bg-[#0A0A10] p-1 rounded-xl border border-white/10 flex items-center gap-1">
        {TABS.map(({ id, label, icon: Icon, color, activeColor }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            title={label}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ${
              activeTab === id ? activeColor : color
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline whitespace-nowrap">{label}</span>
          </button>
        ))}
      </div>

      {/* Date picker */}
      <DatePicker
        value={fechaBase}
        onChange={setFechaBase}
        maxDate={hoyISO()}
        className="w-32 sm:w-36"
      />
    </div>
  );

  if (loading) {
    return (
      <>
        {portalTarget && createPortal(portalContent, portalTarget)}
        <div className="flex h-full items-center justify-center p-8 text-center text-slate-400">
          <div className="animate-pulse flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-violet-400" />
            </div>
            <p className="text-sm font-medium text-slate-400">Cargando métricas del dashboard...</p>
          </div>
        </div>
      </>
    );
  }

  const esHoy = fechaBase === hoyISO();
  const [fy, fm, fd] = fechaBase.split("-").map(Number);
  const fechaCorta = new Date(fy, fm - 1, fd).toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const sufijo = esHoy ? "Hoy" : fechaCorta;

  const statsDisplay: {
    label: string;
    value: string;
    change: string;
    icon: typeof DollarSign;
    accent: "purple" | "white" | "emerald" | "rose" | "sky" | "amber";
  }[] = [
    {
      label: esHoy ? "Ventas del Día" : "Ventas del día",
      value: `$${estadisticas.ventas_hoy.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
      change: `Ingresos ${sufijo}`,
      icon: DollarSign,
      accent: "emerald",
    },
    {
      label: "Tickets / Clientes",
      value: estadisticas.tickets_hoy.toLocaleString("en-US"),
      change: "Operaciones",
      icon: Users,
      accent: "purple",
    },
    {
      label: "Devoluciones",
      value: estadisticas.devoluciones_hoy.toLocaleString("en-US"),
      change: `Retornos ${sufijo}`,
      icon: RotateCcw,
      accent: "rose",
    },
    {
      label: "Prods. Vendidos",
      value: estadisticas.productos_vendidos.toLocaleString("en-US"),
      change: "Unidades",
      icon: Package,
      accent: "sky",
    },
  ];

  return (
    <>
      {portalTarget && createPortal(portalContent, portalTarget)}
      <div className="space-y-4 pb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {statsDisplay.map((stat, index) => (
            <StatCard key={index} {...stat} />
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ChartCard
            title="Ventas Diarias"
            subtitle="Últimos 7 días"
            icon={TrendingUp}
            iconColor="text-violet-400"
            iconBg="bg-violet-500/15"
            data={ventasDiarias}
            type="line"
            chartColor="#8b5cf6"
          />
          <ChartCard
            title="Ventas Semanales"
            subtitle="Últimas 4 semanas (Lunes a Sábado)"
            icon={Calendar}
            iconColor="text-white"
            iconBg="bg-white/[0.06]"
            data={ventasSemanales}
            type="bar"
            chartColor="#e4e4ea"
          />
          <ChartCard
            title="Ventas Mensuales"
            subtitle="Vista anual"
            icon={TrendingUp}
            iconColor="text-violet-300"
            iconBg="bg-violet-500/15"
            data={ventasMensuales}
            type="bar"
            chartColor="#a78bfa"
            xAxisAngle={-35}
          />
          <ChartCard
            title="Ventas Anuales"
            subtitle="Últimos 5 años"
            icon={TrendingUp}
            iconColor="text-white"
            iconBg="bg-white/[0.06]"
            data={ventasAnuales}
            type="bar"
            chartColor="#7c3aed"
          />
        </div>
      </div>
    </>
  );
}
