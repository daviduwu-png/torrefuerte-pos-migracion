import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { ImpresorasConfig } from "./configuracion/ImpresorasConfig";
import { SistemaConfig } from "./configuracion/SistemaConfig";
import { TicketsConfig } from "./configuracion/TicketsConfig";
import { UsuariosConfig } from "./configuracion/UsuariosConfig";
import { Printer, Receipt, Monitor, Users } from "lucide-react";

type Tab = "impresoras" | "tickets" | "sistema" | "usuarios";

const CONFIG_TABS: { id: Tab; label: string; icon: typeof Printer }[] = [
  { id: "impresoras", label: "Impresoras", icon: Printer },
  { id: "tickets", label: "Tickets", icon: Receipt },
  { id: "sistema", label: "Sistema", icon: Monitor },
  { id: "usuarios", label: "Usuarios", icon: Users },
];

export default function Configuracion() {
  const [activeTab, setActiveTab] = useState<Tab>("impresoras");
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setPortalTarget(document.getElementById("header-actions-portal"));
  }, []);

  const tabsContent = (
    <div className="flex items-center gap-1 p-1 bg-[#0A0A10] border border-white/10 rounded-xl">
      {CONFIG_TABS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => setActiveTab(id)}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            activeTab === id
              ? "bg-violet-600 text-white"
              : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
          }`}
        >
          <Icon className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{label}</span>
        </button>
      ))}
    </div>
  );

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-300 h-full min-h-0">
      {portalTarget && createPortal(tabsContent, portalTarget)}

      <div className="flex-1 min-h-0 overflow-hidden">
        <div className="w-full h-full pb-6">
          {activeTab === "impresoras" && <ImpresorasConfig />}
          {activeTab === "tickets" && <TicketsConfig />}
          {activeTab === "sistema" && <SistemaConfig />}
          {activeTab === "usuarios" && <UsuariosConfig />}
        </div>
      </div>
    </div>
  );
}
