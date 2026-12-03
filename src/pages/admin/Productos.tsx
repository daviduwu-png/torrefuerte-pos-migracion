import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { Settings2, BookOpen } from "lucide-react";
import GestionProductos from "./productos/GestionProductos";
import CatalogoProductos from "./productos/CatalogoProductos";


type Mode = "gestion" | "catalogo";

export default function Productos() {
  const [mode, setMode] = useState<Mode>("gestion");
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  const [pendingChangesCount, setPendingChangesCount] = useState(0);
  const [gestionRefresh, setGestionRefresh] = useState(0);
  const [catalogoRefresh, setCatalogoRefresh] = useState(0);

  useEffect(() => {
    setPortalTarget(document.getElementById("header-actions-portal"));
  }, []);

  const handleModeChange = useCallback((next: Mode) => {
    if (next === mode) return;
    setMode(next);
  }, [mode]);

  const switchContent = (
    <div className="bg-[#0A0A10] p-1 rounded-xl border border-white/10 flex items-center gap-1 ml-2">
      <button
        onClick={() => handleModeChange("gestion")}
        className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
          mode === "gestion"
            ? "bg-violet-600 text-white shadow-sm"
            : "text-slate-400 hover:text-white hover:bg-white/[0.05]"
        }`}
      >
        <Settings2 className="w-3.5 h-3.5" />
        Gestión
      </button>
      <button
        onClick={() => handleModeChange("catalogo")}
        className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
          mode === "catalogo"
            ? "bg-white text-[#08080C] shadow-sm"
            : "text-slate-400 hover:text-white hover:bg-white/[0.05]"
        }`}
      >
        <BookOpen className="w-3.5 h-3.5" />
        Facturables
        {pendingChangesCount > 0 && (
          <span className="ml-0.5 px-1.5 py-0.5 bg-violet-600 text-white text-[10px] font-bold rounded-full leading-none">
            {pendingChangesCount}
          </span>
        )}
      </button>
    </div>
  );

  return (
    <div className="flex-1 flex flex-col min-h-0 relative overflow-hidden">
      {portalTarget && createPortal(switchContent, portalTarget)}
      <div className={mode === "gestion" ? "contents" : "hidden"}>
        <GestionProductos
          refreshTrigger={gestionRefresh}
          onDataMutated={() => setCatalogoRefresh((v) => v + 1)}
        />
      </div>
      <div className={mode === "catalogo" ? "contents" : "hidden"}>
        <CatalogoProductos
          refreshTrigger={catalogoRefresh}
          onPendingChangesChange={setPendingChangesCount}
          onDataMutated={() => setGestionRefresh((v) => v + 1)}
        />
      </div>
    </div>
  );
}