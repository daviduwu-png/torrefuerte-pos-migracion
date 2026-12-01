import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Users, FileText, Package } from "lucide-react";
import { ClientesTab, CotizacionesTab, ApartadosTab } from "./gestion";

type TabMode = "clientes" | "cotizaciones" | "apartados";

export default function Gestion() {
  const [activeTab, setActiveTab] = useState<TabMode>("clientes");

  const handleTabChange = (tab: TabMode) => {
    setActiveTab(tab);
  };

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail === "cotizaciones" || detail === "clientes" || detail === "apartados") {
        setActiveTab(detail);
      }
    };
    window.addEventListener("cambiarTabGestion", handler);
    return () => window.removeEventListener("cambiarTabGestion", handler);
  }, []);

  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setPortalTarget(document.getElementById("header-actions-portal"));
  }, []);

  const tabsContent = (
    <div className="bg-[#0A0A10] p-1 rounded-xl border border-white/10 flex items-center gap-1 ml-2">
      <button
        onClick={() => handleTabChange("clientes")}
        className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
          activeTab === "clientes"
            ? "bg-violet-600 text-white shadow-sm"
            : "text-slate-400 hover:text-white hover:bg-white/[0.05]"
        }`}
      >
        <Users className="w-3.5 h-3.5 shrink-0" />
        <span>Clientes</span>
      </button>
      <button
        onClick={() => handleTabChange("cotizaciones")}
        className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
          activeTab === "cotizaciones"
            ? "bg-violet-600 text-white shadow-sm"
            : "text-slate-400 hover:text-white hover:bg-white/[0.05]"
        }`}
      >
        <FileText className="w-3.5 h-3.5 shrink-0" />
        <span>Cotizaciones</span>
      </button>

      <button
        onClick={() => handleTabChange("apartados")}
        className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
          activeTab === "apartados"
            ? "bg-violet-600 text-white shadow-sm"
            : "text-slate-400 hover:text-white hover:bg-white/[0.05]"
        }`}
      >
        <Package className="w-3.5 h-3.5 shrink-0" />
        <span>Apartados</span>
      </button>
    </div>
  );

  return (
    <div className="flex flex-col h-full min-h-0 min-w-0">
      {portalTarget && createPortal(tabsContent, portalTarget)}

      {/* Main Content */}
      <div className="flex-1 relative overflow-y-auto lg:overflow-hidden flex flex-col min-h-0 min-w-0">
        <div className={activeTab === "clientes" ? "contents" : "hidden"}>
          <ClientesTab />
        </div>
        <div className={activeTab === "cotizaciones" ? "contents" : "hidden"}>
          <CotizacionesTab />
        </div>
        <div className={activeTab === "apartados" ? "contents" : "hidden"}>
          <ApartadosTab />
        </div>
      </div>
    </div>
  );
}
