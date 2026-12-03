import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Users, FileText, Package } from "lucide-react";
import { ClientesTab, CotizacionesTab, ApartadosTab } from "./gestion";

type TabMode = "clientes" | "cotizaciones" | "apartados";

const GESTION_TABS: { id: TabMode; label: string; icon: typeof Users }[] = [
  { id: "clientes", label: "Clientes", icon: Users },
  { id: "cotizaciones", label: "Cotizaciones", icon: FileText },
  { id: "apartados", label: "Apartados", icon: Package },
];

export default function Gestion() {
  const [activeTab, setActiveTab] = useState<TabMode>("clientes");
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);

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

  useEffect(() => {
    setPortalTarget(document.getElementById("header-actions-portal"));
  }, []);

  const tabsContent = (
    <div className="bg-[#0A0A10] p-1 rounded-xl border border-white/10 flex items-center gap-1 ml-2">
      {GESTION_TABS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => setActiveTab(id)}
          className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
            activeTab === id
              ? "bg-violet-600 text-white"
              : "text-slate-400 hover:text-white hover:bg-white/[0.05]"
          }`}
        >
          <Icon className="w-3.5 h-3.5 shrink-0" />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );

  return (
    <div className="flex flex-col h-full min-h-0 min-w-0">
      {portalTarget && createPortal(tabsContent, portalTarget)}

      <div className="flex-1 relative overflow-y-auto lg:overflow-hidden flex flex-col min-h-0 min-w-0">
        <div className={activeTab === "clientes" ? "contents" : "hidden"}>
          <ClientesTab />
        </div>
        <div className={activeTab === "cotizaciones" ? "contents" : "hidden"}>
          <CotizacionesTab isActive={activeTab === "cotizaciones"} />
        </div>
        <div className={activeTab === "apartados" ? "contents" : "hidden"}>
          <ApartadosTab isActive={activeTab === "apartados"} />
        </div>
      </div>
    </div>
  );
}
