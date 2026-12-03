import { useState, useEffect } from "react";
import { Save, RefreshCw } from "lucide-react";
import { api } from "../../../api/tauri";
import { notify } from "../../../utils/sileo";

const TICKET_KEYS = [
  "ticket_nombre_local",
  "ticket_rfc",
  "ticket_direccion_1",
  "ticket_direccion_2",
  "ticket_direccion_3",
  "ticket_mensaje",
] as const;

type TicketConfigKey = (typeof TICKET_KEYS)[number];
type TicketConfigState = Record<TicketConfigKey, string>;

const EMPTY_TICKET_CONFIG: TicketConfigState = {
  ticket_nombre_local: "",
  ticket_rfc: "",
  ticket_direccion_1: "",
  ticket_direccion_2: "",
  ticket_direccion_3: "",
  ticket_mensaje: "",
};

const TICKET_FIELDS: {
  key: TicketConfigKey;
  label: string;
  uppercase?: boolean;
}[] = [
  { key: "ticket_nombre_local", label: "Nombre del Local" },
  { key: "ticket_rfc", label: "RFC", uppercase: true },
  { key: "ticket_direccion_1", label: "Dirección (Línea 1)" },
  { key: "ticket_direccion_2", label: "Dirección (Línea 2)" },
  { key: "ticket_direccion_3", label: "Dirección (Línea 3)" },
  { key: "ticket_mensaje", label: "Mensaje de Despedida" },
];

export function TicketsConfig() {
  const [config, setConfig] = useState<TicketConfigState>(EMPTY_TICKET_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    cargarConfig();
  }, []);

  async function cargarConfig() {
    try {
      const res = await api.obtenerConfiguracion();
      if (res.success && res.data) {
        // Extraer únicamente las 6 claves de tickets para nunca sobrescribir otras claves de `configuracion`
        const picked: TicketConfigState = { ...EMPTY_TICKET_CONFIG };
        for (const key of TICKET_KEYS) {
          if (typeof res.data[key] === "string") {
            picked[key] = res.data[key];
          }
        }
        setConfig(picked);
      }
    } catch (error) {
      console.error("Error al cargar configuración", error);
    } finally {
      setLoading(false);
    }
  }

  async function handleGuardar() {
    setSaving(true);
    try {
      const res = await api.guardarConfiguracion(config);
      if (res.success) {
        notify.success({
          title: "Guardado",
          description: "Configuración de tickets actualizada.",
        });
      } else {
        notify.error({ title: "Error", description: res.message });
      }
    } catch {
      notify.error({
        title: "Error",
        description: "No se pudo guardar la configuración.",
      });
    } finally {
      setSaving(false);
    }
  }

  function handleForzarActualizacion() {
    notify.warning({
      title: "¿Actualizar todos los tickets históricos?",
      description:
        "Esto reemplazará el nombre, RFC y dirección en todos los tickets ya emitidos usando los datos guardados.",
      button: {
        title: "Sí, actualizar",
        onClick: async () => {
          setSaving(true);
          try {
            const res = await api.actualizarNombreLocalTickets();
            if (res.success) {
              notify.success({
                title: "Actualizado",
                description:
                  "La información del local se actualizó en los tickets históricos.",
              });
            } else {
              notify.error({ title: "Error", description: res.message });
            }
          } catch {
            notify.error({
              title: "Error",
              description: "No se pudo forzar la actualización de los tickets.",
            });
          } finally {
            setSaving(false);
          }
        },
      },
    });
  }

  const handleChange = (key: TicketConfigKey, value: string) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="bg-[#0E0E15] rounded-2xl border border-white/[0.08] p-6 flex flex-col lg:flex-row gap-6 h-full min-h-0">
      {/* Formulario */}
      <div className="flex-1 flex flex-col gap-5 overflow-y-auto custom-scrollbar min-h-0 pr-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-400 max-w-md">
            Información fiscal y dirección para los recibos
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleForzarActualizacion}
              disabled={loading || saving}
              className="flex items-center gap-2 px-3.5 py-2 bg-[#14141E] hover:bg-white/[0.08] border border-white/10 disabled:opacity-50 text-slate-200 text-xs sm:text-sm font-semibold rounded-xl transition-colors"
            >
              Forzar Nombres
            </button>
            <button
              type="button"
              onClick={handleGuardar}
              disabled={loading || saving}
              className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-700 border border-violet-500/30 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors"
            >
              {saving ? (
                <RefreshCw size={15} className="animate-spin" />
              ) : (
                <Save size={15} />
              )}
              Guardar
            </button>
          </div>
        </div>

        <div className="bg-[#14141E] p-4 sm:p-5 rounded-xl border border-white/[0.08] flex flex-col gap-4">
          {TICKET_FIELDS.map(({ key, label, uppercase }) => (
            <div key={key}>
              <label className="block text-xs font-semibold text-slate-400 mb-1.5">
                {label}
              </label>
              <input
                type="text"
                value={config[key]}
                onChange={(e) =>
                  handleChange(
                    key,
                    uppercase ? e.target.value.toUpperCase() : e.target.value,
                  )
                }
                className={`w-full glass-input rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500 transition-colors border border-white/[0.08] bg-[#0A0A10] ${
                  uppercase ? "font-mono uppercase" : ""
                }`}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Previsualización del Ticket */}
      <div className="w-full lg:w-80 shrink-0 flex flex-col items-center overflow-y-auto custom-scrollbar min-h-0 pb-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4 self-start">
          Previsualización (58mm)
        </h3>

        <div className="bg-[#fcfcfc] text-black w-64 p-4 rounded-lg shadow-xl font-mono text-[10px] leading-tight select-none">
          <div className="text-center font-bold text-base mb-1">
            {config.ticket_nombre_local || "NOMBRE DEL LOCAL"}
          </div>
          <div className="text-center mb-3 text-gray-700">
            RFC: {config.ticket_rfc || "RFC"}
            <br />
            {config.ticket_direccion_1}
            <br />
            {config.ticket_direccion_2}
            <br />
            {config.ticket_direccion_3}
          </div>
          <div className="mb-1">Ticket: 12345</div>
          <div className="mb-2">Fecha: 02/08/2026 14:30</div>
          <div className="border-t border-dashed border-gray-400 my-2" />

          <div className="flex justify-between mb-1">
            <span>Aceite Sintético</span>
            <span>$250.00</span>
          </div>
          <div className="text-gray-600 mb-2">1 x $250.00</div>

          <div className="flex justify-between mb-1">
            <span>Filtro de Aire</span>
            <span>$120.00</span>
          </div>
          <div className="text-gray-600 mb-2">1 x $120.00</div>

          <div className="border-t border-dashed border-gray-400 my-2" />

          <div className="flex justify-between font-bold text-sm mb-1">
            <span>TOTAL:</span>
            <span>$370.00</span>
          </div>
          <div className="flex justify-between">
            <span>RECIBIDO:</span>
            <span>$400.00</span>
          </div>
          <div className="flex justify-between">
            <span>CAMBIO:</span>
            <span>$30.00</span>
          </div>

          <div className="text-center mt-6 mb-2">
            {config.ticket_mensaje || "Gracias por su compra"}
          </div>
        </div>
      </div>
    </div>
  );
}
