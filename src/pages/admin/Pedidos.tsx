import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import PedidosTab from "./gestion/PedidosTabMain";
import HistorialPedidos from "./gestion/pedidos/components/HistorialPedidos";
import { ShoppingCart, History } from "lucide-react";

type Mode = "generar" | "historial";

export default function Pedidos() {
  const [mode, setMode] = useState<Mode>("generar");
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setPortalTarget(document.getElementById("header-actions-portal"));
  }, []);

  const switchContent = (
    <div className="bg-[#0A0A10] p-1 rounded-xl border border-white/10 flex items-center gap-1 ml-2">
      <button
        onClick={() => setMode("generar")}
        className={`flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
          mode === "generar"
            ? "bg-violet-600 text-white shadow-sm"
            : "text-slate-400 hover:text-white hover:bg-white/[0.05]"
        }`}
      >
        <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
        <span>Pedidos</span>
      </button>
      <button
        onClick={() => setMode("historial")}
        className={`flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
          mode === "historial"
            ? "bg-violet-600 text-white shadow-sm"
            : "text-slate-400 hover:text-white hover:bg-white/[0.05]"
        }`}
      >
        <History className="w-3.5 h-3.5 shrink-0" />
        <span>Historial</span>
      </button>
    </div>
  );

  return (
    <div className="flex flex-col h-full min-h-0 min-w-0">
      {portalTarget && createPortal(switchContent, portalTarget)}
      <div className="flex-1 relative overflow-y-auto lg:overflow-hidden flex flex-col min-h-0 min-w-0">
        <div className={mode === "generar" ? "contents" : "hidden"}>
          <PedidosTab />
        </div>
        <div className={mode === "historial" ? "contents" : "hidden"}>
          <HistorialPedidos isActive={mode === "historial"} />
        </div>
      </div>
    </div>
  );
}
