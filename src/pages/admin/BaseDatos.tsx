import { useState, useEffect } from "react";
import {
  Download,
  Upload,
  Info,
  FolderOpen,
  Database,
  RotateCcw,
  Cloud,
  Check,
  Save,
  Eye,
  EyeOff,
  X,
} from "lucide-react";
import { StyledSwal as Swal } from "../../utils/swal";
import { api } from "../../api/tauri";

export default function BaseDatos() {
  const [backingUp, setBackingUp] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [restoreFile, setRestoreFile] = useState<File | null>(null);
  const [showSecret, setShowSecret] = useState(false);

  // R2 Config State
  const [r2Config, setR2Config] = useState({
    enabled: false,
    accessKey: "",
    secretKey: "",
    endpoint: "",
    bucketName: "",
  });
  const [testingR2, setTestingR2] = useState(false);
  const [savingR2, setSavingR2] = useState(false);

  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const res = await api.obtenerConfiguracion();
        if (res.success && res.data) {
          setR2Config({
            enabled: res.data.r2_enabled === "true",
            accessKey: res.data.r2_access || "",
            secretKey: res.data.r2_secret || "",
            endpoint: res.data.r2_endpoint || "",
            bucketName: res.data.r2_bucket || "",
          });
        }
      } catch (err) {
        console.error("Error al cargar configuración", err);
      }
    };
    fetchConfig();
  }, []);

  const handleBackup = async () => {
    const result = await Swal.fire({
      title: "¿Generar Respaldo Manual?",
      text: "Se guardará localmente y, si está configurado, se enviará a R2.",
      icon: "question",
      showCancelButton: true,
      cancelButtonText: "Cancelar",
      confirmButtonText: "Sí, crear",
    });

    if (!result.isConfirmed) return;

    setBackingUp(true);
    try {
      const res = await api.crearRespaldo("manual");
      if (res.success) {
        await Swal.fire({
          title: "¡Respaldo Creado!",
          html: `El respaldo se ha generado exitosamente.<br/><br/><small style="color:#a0a0b2">Ubicación: ${res.data || ""}</small>`,
          icon: "success",
        });
      } else {
        throw new Error(res.message);
      }
    } catch (error: any) {
      console.error(error);
      await Swal.fire({
        title: "Error",
        text: error.message || "No se pudo generar el respaldo.",
        icon: "error",
      });
    } finally {
      setBackingUp(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setRestoreFile(file);
  };

  const handleRestore = async () => {
    if (!restoreFile) return;

    const result = await Swal.fire({
      title: "¿Restaurar Base de Datos?",
      html: `Se reemplazará la información actual por la del archivo: <b style="color:#ffffff">${restoreFile.name}</b>.<br><br>
             <span style="color:#fb7185">Se creará un respaldo de seguridad automático antes de proceder.</span>`,
      icon: "warning",
      showCancelButton: true,
      cancelButtonText: "Cancelar",
      confirmButtonText: "Sí, restaurar",
    });

    if (!result.isConfirmed) return;

    setRestoring(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const b64 = reader.result?.toString().split(",")[1];
          if (!b64) reject(new Error("Error al leer el archivo"));
          else resolve(b64);
        };
        reader.onerror = () => reject(new Error("Error al leer el archivo"));
        reader.readAsDataURL(restoreFile);
      });

      const res = await api.restaurarBaseDatos(base64);

      if (res.success) {
        await Swal.fire({
          title: "¡Éxito!",
          text: res.message || "Base de datos restaurada. El sistema se reiniciará ahora.",
          icon: "success",
        });
        window.location.reload();
      } else {
        throw new Error(res.message);
      }
    } catch (error: any) {
      console.error(error);
      await Swal.fire({
        title: "Error",
        text: error.message || "Fallo en la restauración",
        icon: "error",
      });
    } finally {
      setRestoring(false);
    }
  };

  const handleTestR2 = async () => {
    const accessKey = r2Config.accessKey.trim();
    const secretKey = r2Config.secretKey.trim();
    const endpoint = r2Config.endpoint.trim();
    const bucketName = r2Config.bucketName.trim();

    if (!accessKey || !secretKey || !endpoint || !bucketName) {
      Swal.fire({
        title: "Campos incompletos",
        text: "Completa el Endpoint, Bucket Name, Access Key y Secret Key antes de probar la conexión.",
        icon: "warning",
      });
      return;
    }

    setTestingR2(true);
    try {
      const res = await api.probarConexionR2(
        accessKey,
        secretKey,
        endpoint,
        bucketName,
      );
      if (res.success) {
        Swal.fire({
          title: "Conexión Exitosa",
          text: "Las credenciales de Cloudflare R2 son correctas.",
          icon: "success",
        });
      } else {
        throw new Error(res.message);
      }
    } catch (err: any) {
      Swal.fire(
        "Error de Conexión",
        err.message || "No se pudo conectar a R2",
        "error",
      );
    } finally {
      setTestingR2(false);
    }
  };

  const handleSaveR2 = async () => {
    setSavingR2(true);
    try {
      const res = await api.guardarConfiguracion({
        r2_enabled: r2Config.enabled ? "true" : "false",
        r2_access: r2Config.accessKey.trim(),
        r2_secret: r2Config.secretKey.trim(),
        r2_endpoint: r2Config.endpoint.trim(),
        r2_bucket: r2Config.bucketName.trim(),
      });
      if (!res.success) {
        throw new Error(res.message || "No se pudo guardar la configuración");
      }
      await Swal.fire({
        title: "¡Configuración Guardada!",
        text: "Configuración de Cloudflare R2 guardada correctamente.",
        icon: "success",
        timer: 2000,
        showConfirmButton: false,
      });
    } catch (err: any) {
      Swal.fire("Error", err.message || "Fallo al guardar", "error");
    } finally {
      setSavingR2(false);
    }
  };

  const isLocalBusy = backingUp || restoring;

  return (
    <div className="w-full lg:h-full pb-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:h-full items-stretch animate-in fade-in duration-300">
        {/* Gestión Local (Izquierda) */}
        <div className="bg-[#0E0E15] rounded-2xl overflow-hidden border border-white/[0.08] flex flex-col">
          <div className="px-6 py-4 bg-[#0A0A10] border-b border-white/[0.08] flex items-center gap-3 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-violet-500/12 border border-violet-500/25 flex items-center justify-center shrink-0">
              <Database className="w-4 h-4 text-violet-300" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-base text-white truncate">
                Gestión Local de Base de Datos
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                Respaldos manuales, automáticos y restauración
              </p>
            </div>
          </div>

          <div className="p-6 space-y-6 flex-1 flex flex-col overflow-y-auto custom-scrollbar min-h-0">
            {/* Respaldo Manual + Info Automáticos */}
            <div className="flex flex-col gap-5 pb-6 border-b border-white/[0.06]">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-violet-500/12 border border-violet-500/25 rounded-xl flex items-center justify-center shrink-0">
                  <Download className="w-5 h-5 text-violet-300" />
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="text-sm sm:text-base font-bold text-white mb-1">
                    Respaldo Manual
                  </h4>
                  <p className="text-slate-400 text-xs sm:text-sm mb-4 leading-relaxed">
                    Genera una copia completa en{" "}
                    <code className="bg-[#0A0A10] border border-white/10 px-2 py-0.5 rounded-md text-slate-200 font-mono text-xs break-all inline-block mt-1">
                      ~/TorreFuerte/Respaldos/Manuales
                    </code>
                    . Recomendable antes de cambios importantes.
                  </p>
                  <button
                    type="button"
                    onClick={handleBackup}
                    disabled={isLocalBusy}
                    className="px-5 py-2.5 bg-violet-600 hover:bg-violet-700 text-white border border-violet-500/30 rounded-xl font-bold transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed w-fit text-sm"
                  >
                    {backingUp ? (
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    {backingUp ? "Creando respaldo..." : "Crear Respaldo Ahora"}
                  </button>
                </div>
              </div>

              <div className="bg-[#0A0A10] border border-white/[0.08] rounded-xl p-4 flex items-start gap-3.5">
                <div className="w-8 h-8 rounded-lg bg-violet-500/12 border border-violet-500/25 flex items-center justify-center shrink-0 mt-0.5">
                  <Info className="w-4 h-4 text-violet-300" />
                </div>
                <div className="min-w-0">
                  <h6 className="font-bold text-xs sm:text-sm text-white mb-1">
                    Respaldos Automáticos
                  </h6>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    El sistema realiza copias de seguridad diarias al{" "}
                    <span className="text-violet-300 font-semibold">
                      iniciar sesión
                    </span>{" "}
                    en{" "}
                    <code className="text-slate-200 bg-[#14141E] border border-white/10 px-2 py-0.5 rounded-md font-mono text-[11px] break-all inline-block mt-1">
                      ~/TorreFuerte/Respaldos/Automaticos
                    </code>
                    <span className="block text-slate-500 text-[11px] mt-1.5">
                      Historial rotativo de 7 días.
                    </span>
                  </p>
                </div>
              </div>
            </div>

            {/* Restaurar Sistema */}
            <div className="pt-1 flex-1 flex flex-col">
              <div className="flex items-start gap-4 flex-1">
                <div className="w-10 h-10 bg-rose-500/12 border border-rose-500/25 rounded-xl flex items-center justify-center shrink-0">
                  <RotateCcw className="w-5 h-5 text-rose-400" />
                </div>
                <div className="flex-1 min-w-0 flex flex-col">
                  <h4 className="text-sm sm:text-base font-bold text-rose-400 mb-1">
                    Restaurar Sistema
                  </h4>
                  <p className="text-slate-400 text-xs sm:text-sm mb-4 leading-relaxed">
                    Carga un archivo{" "}
                    <code className="bg-[#0A0A10] border border-white/10 px-1.5 py-0.5 rounded text-slate-200 font-mono text-xs">
                      .db
                    </code>{" "}
                    o{" "}
                    <code className="bg-[#0A0A10] border border-white/10 px-1.5 py-0.5 rounded text-slate-200 font-mono text-xs">
                      .sqlite
                    </code>
                    .{" "}
                    <span className="text-rose-400 font-semibold">
                      Reemplazará todos los datos actuales.
                    </span>
                  </p>

                  <div className="flex flex-col gap-3 mt-auto">
                    <div className="w-full">
                      <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5 block">
                        Seleccionar archivo
                      </label>
                      <div className="flex items-center gap-2">
                        <div className="relative group cursor-pointer flex-1 min-w-0">
                          <input
                            type="file"
                            accept=".db,.sqlite,.sqlite3"
                            onChange={handleFileChange}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                          />
                          <div className="flex items-center w-full">
                            <div className="bg-[#14141E] border border-white/10 text-slate-200 px-3.5 py-2.5 rounded-l-xl group-hover:bg-white/[0.08] transition-colors flex items-center gap-2 shrink-0 text-xs sm:text-sm font-semibold">
                              <FolderOpen className="w-4 h-4 text-violet-300" />
                              Examinar
                            </div>
                            <div
                              className={`bg-[#0A0A10] border-y border-r border-white/10 px-3.5 py-2.5 rounded-r-xl flex-1 truncate text-xs sm:text-sm ${
                                restoreFile
                                  ? "text-white font-medium"
                                  : "text-slate-500"
                              }`}
                            >
                              {restoreFile
                                ? restoreFile.name
                                : "Ningún archivo seleccionado"}
                            </div>
                          </div>
                        </div>

                        {restoreFile && (
                          <button
                            type="button"
                            onClick={() => setRestoreFile(null)}
                            title="Quitar archivo"
                            className="p-2.5 rounded-xl bg-[#14141E] hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/30 text-slate-400 hover:text-rose-300 transition-colors shrink-0"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleRestore}
                      disabled={isLocalBusy || !restoreFile}
                      className="w-full px-6 py-2.5 bg-rose-600 hover:bg-rose-700 text-white border border-rose-500/30 rounded-xl font-bold transition-colors flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed text-sm"
                    >
                      {restoring ? (
                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      {restoring ? "Restaurando..." : "Restaurar Base de Datos"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Sincronización en Nube R2 (Derecha) */}
        <div className="bg-[#0E0E15] rounded-2xl overflow-hidden border border-white/[0.08] flex flex-col">
          <div className="px-6 py-4 bg-[#0A0A10] border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-violet-500/12 border border-violet-500/25 flex items-center justify-center shrink-0">
                <Cloud className="w-4 h-4 text-violet-300" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-sm sm:text-base text-white truncate">
                  Respaldos en Nube (Cloudflare R2)
                </h3>
                <p className="text-[11px] text-slate-400 truncate">
                  S3 compatible · Respaldo remoto por HTTPS
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <span
                className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${
                  r2Config.enabled
                    ? "bg-emerald-500/12 border-emerald-500/30 text-emerald-300"
                    : "bg-white/[0.04] border-white/10 text-slate-500"
                }`}
              >
                {r2Config.enabled ? "Activo" : "Inactivo"}
              </span>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  className="sr-only peer"
                  checked={r2Config.enabled}
                  onChange={(e) =>
                    setR2Config({ ...r2Config, enabled: e.target.checked })
                  }
                />
                <div className="w-11 h-6 bg-[#14141E] border border-white/15 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-violet-600 peer-checked:border-violet-400/40" />
              </label>
            </div>
          </div>

          <div className="p-6 flex-1 flex flex-col overflow-y-auto custom-scrollbar min-h-0">
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed mb-5">
              Configura tus credenciales de Cloudflare R2 o S3 compatible para
              subir tus respaldos automáticamente a la nube.
            </p>

            <div className="grid grid-cols-1 gap-4 flex-1">
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5 block">
                  Endpoint (URL)
                </label>
                <input
                  type="text"
                  value={r2Config.endpoint}
                  onChange={(e) =>
                    setR2Config({ ...r2Config, endpoint: e.target.value })
                  }
                  placeholder="ej. https://<account-id>.r2.cloudflarestorage.com"
                  className="glass-input w-full bg-[#0A0A10] border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-slate-500 text-sm focus:border-violet-500 focus:outline-none transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                  disabled={!r2Config.enabled}
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5 block">
                  Bucket Name
                </label>
                <input
                  type="text"
                  value={r2Config.bucketName}
                  onChange={(e) =>
                    setR2Config({ ...r2Config, bucketName: e.target.value })
                  }
                  placeholder="ej. torrefuerte-backups"
                  className="glass-input w-full bg-[#0A0A10] border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-slate-500 text-sm focus:border-violet-500 focus:outline-none transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                  disabled={!r2Config.enabled}
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5 block">
                  Access Key ID
                </label>
                <input
                  type="text"
                  value={r2Config.accessKey}
                  onChange={(e) =>
                    setR2Config({ ...r2Config, accessKey: e.target.value })
                  }
                  placeholder="Ingresa tu Access Key ID"
                  className="glass-input w-full bg-[#0A0A10] border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-slate-500 text-sm font-mono focus:border-violet-500 focus:outline-none transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                  disabled={!r2Config.enabled}
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5 block">
                  Secret Access Key
                </label>
                <div className="relative">
                  <input
                    type={showSecret ? "text" : "password"}
                    value={r2Config.secretKey}
                    onChange={(e) =>
                      setR2Config({ ...r2Config, secretKey: e.target.value })
                    }
                    placeholder="••••••••••••••••••••••••"
                    className="glass-input w-full bg-[#0A0A10] border border-white/10 rounded-xl pl-4 pr-10 py-2.5 text-white placeholder-slate-500 text-sm font-mono focus:border-violet-500 focus:outline-none transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                    disabled={!r2Config.enabled}
                  />
                  <button
                    type="button"
                    disabled={!r2Config.enabled}
                    onClick={() => setShowSecret((v) => !v)}
                    aria-label={showSecret ? "Ocultar clave" : "Mostrar clave"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white disabled:opacity-30 transition-colors"
                  >
                    {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3 mt-6 pt-5 border-t border-white/[0.06]">
              <button
                type="button"
                onClick={handleTestR2}
                disabled={!r2Config.enabled || testingR2 || !r2Config.accessKey.trim()}
                className="w-full sm:w-auto px-4 py-2.5 bg-[#14141E] hover:bg-white/[0.08] border border-white/10 text-slate-200 rounded-xl text-sm font-bold transition-colors flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {testingR2 ? (
                  <span className="w-4 h-4 border-2 border-slate-400/30 border-t-slate-200 rounded-full animate-spin" />
                ) : (
                  <Check className="w-4 h-4 text-violet-300" />
                )}
                Probar Conexión
              </button>
              <button
                type="button"
                onClick={handleSaveR2}
                disabled={savingR2}
                className="w-full sm:flex-1 px-5 py-2.5 bg-violet-600 hover:bg-violet-700 text-white border border-violet-500/30 rounded-xl text-sm font-bold transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {savingR2 ? (
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                Guardar Cambios
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
