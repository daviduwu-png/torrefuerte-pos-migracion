import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  DollarSign,
  Package,
  RotateCcw,
  Users,
  TrendingUp,
  Calendar,
  LayoutGrid,
  Receipt,
  Ban,
  Wallet,
  SlidersHorizontal,
} from "lucide-react";
import {
  useDashboard,
  StatCard,
  ChartCard,
  FiscalDonutCard,
  TopProductosCard,
} from "./dashboard";
import DatePicker from "../../components/ui/DatePicker";
import { getFechaHoy } from "../../utils/dateFormat";

type DashboardTab = "general" | "facturables" | "no_facturables";

const TABS: {
  id: DashboardTab;
  label: string;
  desc: string;
  icon: typeof LayoutGrid;
}[] = [
  {
    id: "general",
    label: "General",
    desc: "Todas las ventas",
    icon: LayoutGrid,
  },
  {
    id: "facturables",
    label: "Facturables",
    desc: "Solo productos facturables",
    icon: Receipt,
  },
  {
    id: "no_facturables",
    label: "No Facturables",
    desc: "Solo productos no facturables",
    icon: Ban,
  },
];

function tabToFacturable(tab: DashboardTab): boolean | null {
  if (tab === "facturables") return true;
  if (tab === "no_facturables") return false;
  return null;
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<DashboardTab>("general");
  const [fechaBase, setFechaBase] = useState<string>(getFechaHoy());
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setPortalTarget(document.getElementById("header-actions-portal"));
  }, []);

  const {
    loading,
    initialLoaded,
    estadisticas,
    ventasDiarias,
    ventasSemanales,
    ventasMensuales,
    ventasAnuales,
  } = useDashboard(tabToFacturable(activeTab), fechaBase);

  const hoy = getFechaHoy();
  const esHoy = fechaBase === hoy;

  // Header global: únicamente control de fecha (aplica a todo el dashboard)
  const portalContent = (
    <div className="flex items-center gap-2">
      {!esHoy && (
        <button
          type="button"
          onClick={() => setFechaBase(hoy)}
          className="h-9 px-3 rounded-xl bg-violet-500/12 hover:bg-violet-500/20 text-violet-300 border border-violet-500/30 text-xs font-bold transition-colors whitespace-nowrap"
          title="Volver a la fecha de hoy"
        >
          Hoy
        </button>
      )}
      <DatePicker
        value={fechaBase}
        onChange={setFechaBase}
        maxDate={hoy}
        className="w-36 sm:w-40"
      />
    </div>
  );

  if (loading && !initialLoaded) {
    return (
      <>
        {portalTarget && createPortal(portalContent, portalTarget)}
        <div className="flex h-full items-center justify-center p-8 text-center text-slate-400">
          <div className="animate-pulse flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-violet-500/12 border border-violet-500/25 flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-violet-400" />
            </div>
            <p className="text-sm font-medium text-slate-400">
              Cargando métricas del dashboard...
            </p>
          </div>
        </div>
      </>
    );
  }

  const [fy, fm, fd] = fechaBase.split("-").map(Number);
  const fechaCorta = new Date(fy, fm - 1, fd).toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const sufijo = esHoy ? "Hoy" : fechaCorta;
  const activeTabInfo = TABS.find((t) => t.id === activeTab) ?? TABS[0];

  const margenDia =
    estadisticas.ventas_hoy > 0
      ? `${((estadisticas.ganancia_hoy / estadisticas.ventas_hoy) * 100).toFixed(1)}% margen`
      : "0% margen";

  const mixtos = estadisticas.tickets_mixtos;
  const ticketsLabel =
    activeTab === "facturables"
      ? "Tickets c/ Fact."
      : activeTab === "no_facturables"
        ? "Tickets c/ No Fact."
        : "Tickets";

  const ticketsProm =
    estadisticas.tickets_hoy > 0
      ? `Prom. $${estadisticas.ticket_promedio.toLocaleString("en-US", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`
      : "Sin ventas";

  const ticketsSubtext =
    estadisticas.tickets_hoy > 0 && mixtos > 0
      ? `${ticketsProm} · ${activeTab === "general" ? "" : "incl. "}${mixtos} ${mixtos === 1 ? "mixto" : "mixtos"}`
      : ticketsProm;

  const ticketsHelp =
    activeTab === "general"
      ? `Total de tickets con ventas activas en ${sufijo.toLowerCase()} (no cuenta tickets devueltos por completo).${
          mixtos > 0
            ? ` Hay ${mixtos} ${mixtos === 1 ? "ticket mixto que lleva" : "tickets mixtos que llevan"} productos facturables y no facturables a la vez; aparece en ambas pestañas, pero aquí se cuenta una sola vez.`
            : " El promedio se calcula dividiendo las Ventas del Día entre el total de Tickets."
        }`
      : `Tickets que incluyen al menos un producto ${
          activeTab === "facturables" ? "facturable" : "no facturable"
        }.${
          mixtos > 0
            ? ` Incluye ${mixtos} ${mixtos === 1 ? "ticket mixto" : "tickets mixtos"} que también lleva productos del otro tipo, por eso aparece en ambas pestañas pero en General se cuenta una sola vez.`
            : ""
        }`;

  const statsDisplay: {
    label: string;
    value: string;
    change: string;
    icon: typeof DollarSign;
    accent: "purple" | "white" | "emerald" | "rose" | "sky" | "amber";
    helpText: string;
  }[] = [
    {
      label: "Ventas del Día",
      value: `$${estadisticas.ventas_hoy.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
      change: sufijo,
      icon: DollarSign,
      accent: "white",
      helpText:
        "Dinero total vendido en la fecha seleccionada según la pestaña activa (General, Facturables o No Facturables), ya descontando devoluciones.",
    },
    {
      label: "Ganancia Neta",
      value: `$${estadisticas.ganancia_hoy.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
      change: margenDia,
      icon: Wallet,
      accent: "purple",
      helpText:
        "Ganancia libre tras restar el costo de compra de cada producto vendido. El % de margen indica cuánto de cada peso vendido es utilidad.",
    },
    {
      label: ticketsLabel,
      value: estadisticas.tickets_hoy.toLocaleString("en-US"),
      change: ticketsSubtext,
      icon: Users,
      accent: "white",
      helpText: ticketsHelp,
    },
    {
      label: "Prods. Vendidos",
      value: estadisticas.productos_vendidos.toLocaleString("en-US"),
      change: "Unidades",
      icon: Package,
      accent: "white",
      helpText:
        "Suma total de piezas, metros o kilos vendidos en los tickets activos de esta fecha.",
    },
    {
      label: "Devoluciones",
      value: estadisticas.devoluciones_hoy.toLocaleString("en-US"),
      change: sufijo,
      icon: RotateCcw,
      accent: "rose",
      helpText:
        "Cantidad de devoluciones registradas en la fecha seleccionada según la pestaña activa (General, Facturables o No Facturables).",
    },
  ];

  return (
    <>
      {portalTarget && createPortal(portalContent, portalTarget)}
      <div
        className={`space-y-4 pb-6 transition-opacity duration-150 ${
          loading ? "opacity-60 pointer-events-none" : "opacity-100"
        }`}
      >
        {/* Bloque 1: Resumen Global del Día (Dona Fiscal + Métodos de Pago + Top 5) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
          <div className="xl:col-span-7 flex flex-col">
            <FiscalDonutCard estadisticas={estadisticas} sufijo={sufijo} />
          </div>
          <div className="xl:col-span-5 flex flex-col">
            <TopProductosCard items={estadisticas.top_productos} sufijo={sufijo} />
          </div>
        </div>

        {/* Alerta discreta de stock bajo global */}
        {estadisticas.stock_bajo > 0 && (
          <div className="bg-[#0E0E15] border border-white/[0.08] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0 text-xs">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-slate-300">
                Tienes{" "}
                <strong className="text-white font-mono tabular-nums">
                  {estadisticas.stock_bajo.toLocaleString("en-US")}
                </strong>{" "}
                {estadisticas.stock_bajo === 1 ? "producto" : "productos"} con stock bajo (&lt; 10 uds.).
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate("/admin/productos?stock=bajo")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-violet-600 text-slate-200 hover:text-white border border-white/10 hover:border-violet-500 text-xs font-semibold transition-colors shrink-0"
            >
              <span>Ver catálogo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Bloque 2: Barra de filtro fiscal para KPIs y Gráficas Históricas */}
        <div className="pt-1">
          <div className="bg-[#0E0E15] border border-white/[0.08] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-violet-500/12 border border-violet-500/25 flex items-center justify-center shrink-0">
                <SlidersHorizontal className="w-4 h-4 text-violet-300" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-white leading-tight truncate">
                  Métricas e Histórico
                </h2>
                <p className="text-[11px] text-slate-400 truncate">
                  {activeTabInfo.desc} · {sufijo}
                </p>
              </div>
            </div>

            <div className="bg-[#0A0A10] p-1 rounded-xl border border-white/10 inline-flex items-center gap-1">
              {TABS.map(({ id, label, icon: Icon }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    title={label}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      isActive
                        ? "bg-white text-[#0A0A10]"
                        : "text-slate-400 hover:text-white hover:bg-white/[0.05]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="whitespace-nowrap">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* KPIs principales (filtrados por el selector fiscal) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
          {statsDisplay.map((stat) => (
            <StatCard key={stat.label} {...stat} />
          ))}
        </div>

        {/* Gráficas históricas (filtradas por el selector fiscal) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ChartCard
            title="Ventas Diarias"
            subtitle={`Últimos 7 días · hasta ${sufijo}`}
            helpText="Total vendido cada día durante los últimos 7 días hasta la fecha elegida. El acumulado suma los 7 días mostrados y cambia según la pestaña activa."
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
            helpText="Ventas de lunes a sábado de las últimas 4 semanas hasta la fecha elegida (no incluye domingos). El acumulado suma las 4 semanas mostradas y cambia según la pestaña activa."
            icon={Calendar}
            iconColor="text-white"
            iconBg="bg-white/[0.06]"
            data={ventasSemanales}
            type="bar"
            chartColor="#e4e4ea"
          />
          <ChartCard
            title="Ventas Mensuales"
            subtitle="Últimos 12 meses"
            helpText="Ventas mes a mes de los últimos 12 meses hasta la fecha elegida. El acumulado suma esos 12 meses y cambia según la pestaña activa."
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
            helpText="Ventas de los últimos 5 años hasta la fecha elegida. El acumulado suma los 5 años mostrados y cambia según la pestaña activa."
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
