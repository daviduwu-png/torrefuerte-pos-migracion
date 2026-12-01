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
  Server
} from "lucide-react";
import { StyledSwal as Swal } from "../../utils/swal";
import { api } from "../../api/tauri";

export default function BaseDatos() {
  const [loading, setLoading] = useState(false);
  const [restoreFile, setRestoreFile] = useState<File | null>(null);

  // R2 Config State
  const [r2Config, setR2Config] = useState({
    enabled: false,
    accessKey: "",
    secretKey: "",
    endpoint: "",
    bucketName: ""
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
            bucketName: res.data.r2_bucket || ""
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

    if (result.isConfirmed) {
      setLoading(true);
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
        setLoading(false);
      }
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const arrayBuffer = await file.arrayBuffer();
      const filePath = (file as any).path || file.name;
      const fileWithPath = new File([arrayBuffer], file.name);
      (fileWithPath as any).path = filePath;

      setRestoreFile(fileWithPath);
    } catch (error) {
      console.error("Error al procesar archivo:", error);
      setRestoreFile(file);
    }
  };

  const handleRestore = async () => {
    if (!restoreFile) {
      await Swal.fire({
        title: "Atención",
        text: "Selecciona un archivo primero",
        icon: "warning",
      });
      return;
    }

    const result = await Swal.fire({
      title: "¿Restaurar Base de Datos?",
      html: `Se reemplazará la información actual por la del archivo: <b style="color:#ffffff">${restoreFile.name}</b>.<br><br>
             <span style="color:#fb7185">Se creará un respaldo de seguridad automático antes de proceder.</span>`,
      icon: "warning",
      showCancelButton: true,
      cancelButtonText: "Cancelar",
      confirmButtonText: "Sí, restaurar",
    });

    if (result.isConfirmed) {
      setLoading(true);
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
            text: "Base de datos restaurada. El sistema se reiniciará ahora.",
            icon: "success",
          }).then(() => {
            window.location.reload();
          });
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
        setLoading(false);
      }
    }
  };

  const handleTestR2 = async () => {
    // Validar todos los campos antes de intentar la conexión
    if (!r2Config.accessKey || !r2Config.secretKey || !r2Config.endpoint || !r2Config.bucketName) {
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
        r2Config.accessKey,
        r2Config.secretKey,
        r2Config.endpoint,
        r2Config.bucketName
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
    } catch(err: any) {
      Swal.fire("Error de Conexión", err.message || "No se pudo conectar a R2", "error");
    } finally {
      setTestingR2(false);
    }
  };

  const handleSaveR2 = async () => {
    setSavingR2(true);
    try {
      await api.guardarConfiguracion({
        r2_enabled: r2Config.enabled ? "true" : "false",
        r2_access: r2Config.accessKey,
        r2_secret: r2Config.secretKey,
        r2_endpoint: r2Config.endpoint,
        r2_bucket: r2Config.bucketName,
      });
      await Swal.fire({
        title: "¡Configuración Guardada!",
        text: "Configuración de Cloudflare R2 guardada correctamente.",
        icon: "success",
        timer: 2000,
        showConfirmButton: false,
      });
    } catch(err: any) {
       Swal.fire("Error", err.message || "Fallo al guardar", "error");
    } finally {
      setSavingR2(false);
    }
  };

  return (
    <div className="w-full lg:h-full pb-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:h-full items-stretch animate-in fade-in duration-300">
        {/* Main Operations Card (Left) */}
        <div className="bg-[#0E0E15] rounded-2xl overflow-hidden border border-white/[0.08] flex flex-col">
          <div className="px-6 py-4 bg-[#0A0A10] border-b border-white/[0.08] flex items-center gap-3 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/12 border border-amber-500/30 flex items-center justify-center shrink-0">
              <Database className="w-4 h-4 text-amber-400" />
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
            {/* Manual Backup & Auto Info stacked */}
            <div className="flex flex-col gap-5 pb-6 border-b border-white/[0.06]">
              {/* Manual Backup Section */}
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 bg-violet-500/15 border border-violet-500/30 rounded-xl flex items-center justify-center shrink-0">
                  <Download className="w-5 h-5 text-violet-400" />
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="text-base font-bold text-white mb-1.5">
                    Respaldo Manual
                  </h4>
                  <p className="text-slate-400 text-xs sm:text-sm mb-4 leading-relaxed">
                    Genera una copia completa en tu carpeta{" "}
                    <code className="bg-[#0A0A10] border border-white/10 px-2 py-0.5 rounded-md text-violet-200 font-mono text-xs break-all inline-block mt-1">
                      TorreFuerte/Respaldos/Manuales
                    </code>
                    . Muy recomendable antes de cambios importantes.
                  </p>
                  <button
                    onClick={handleBackup}
                    disabled={loading}
                    className="px-5 py-2.5 bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white border border-violet-400/30 rounded-xl font-bold transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed w-fit text-sm"
                  >
                    {loading ? (
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    Crear Respaldo Ahora
                  </button>
                </div>
              </div>

              {/* Automatic Info Section */}
              <div className="bg-[#0A0A10] border border-violet-500/25 rounded-xl p-4 sm:p-5 flex items-start gap-3.5">
                <div className="w-8 h-8 rounded-lg bg-violet-500/15 border border-violet-500/30 flex items-center justify-center shrink-0 mt-0.5">
                  <Info className="w-4 h-4 text-violet-300" />
                </div>
                <div className="min-w-0">
                  <h6 className="font-bold text-sm text-white mb-1">
                    Respaldos Automáticos
                  </h6>
                  <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                    El sistema realiza copias de seguridad todos los días al{" "}
                    <span className="text-violet-300 font-semibold">iniciar sesión</span>.
                    <br />
                    Se guardan en:{" "}
                    <code className="text-violet-200 bg-[#14141E] border border-white/10 px-2 py-0.5 rounded-md font-mono text-xs break-all inline-block mt-1">
                      TorreFuerte/Respaldos/Automaticos
                    </code>
                    <br />
                    <span className="text-slate-500 text-xs mt-1.5 inline-block">
                      Mantiene un historial rotativo de 7 días.
                    </span>
                  </p>
                </div>
              </div>
            </div>

            {/* Restore Section */}
            <div className="pt-1 flex-1 flex flex-col">
              <div className="flex items-start gap-4 flex-1">
                <div className="w-11 h-11 bg-rose-500/12 border border-rose-500/30 rounded-xl flex items-center justify-center shrink-0">
                  <RotateCcw className="w-5 h-5 text-rose-400" />
                </div>
                <div className="flex-1 min-w-0 flex flex-col">
                  <h4 className="text-base font-bold text-rose-400 mb-1.5">
                    Restaurar Sistema
                  </h4>
                  <p className="text-slate-400 text-xs sm:text-sm mb-4 leading-relaxed">
                    Carga un archivo <code className="bg-[#0A0A10] border border-white/10 px-1.5 py-0.5 rounded text-slate-200 font-mono text-xs">.db</code> o{" "}
                    <code className="bg-[#0A0A10] border border-white/10 px-1.5 py-0.5 rounded text-slate-200 font-mono text-xs">.sqlite</code>{" "}
                    previamente respaldado. <br />
                    <span className="text-rose-400 font-bold">
                      ADVERTENCIA:
                    </span>{" "}
                    Esta acción reemplazará todos los datos actuales.
                  </p>

                  <div className="flex flex-col gap-3.5 mt-auto">
                    <div className="w-full">
                      <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 block">
                        Seleccionar archivo
                      </label>
                      <div className="relative group cursor-pointer">
                        <input
                          type="file"
                          accept=".db,.sqlite,.sqlite3"
                          onChange={handleFileChange}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                        />
                        <div className="flex items-center w-full">
                          <div className="bg-[#14141E] border border-white/10 text-slate-200 px-4 py-2.5 rounded-l-xl group-hover:bg-white/[0.08] transition-colors flex items-center gap-2 shrink-0 text-sm font-semibold">
                            <FolderOpen className="w-4 h-4 text-amber-300" /> Examinar
                          </div>
                          <div
                            className={`bg-[#0A0A10] border-y border-r border-white/10 px-4 py-2.5 rounded-r-xl flex-1 truncate text-sm ${
                              restoreFile ? "text-emerald-300 font-medium" : "text-slate-500"
                            }`}
                          >
                            {restoreFile
                              ? restoreFile.name
                              : "Ningún archivo seleccionado"}
                          </div>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={handleRestore}
                      disabled={loading}
                      className="w-full px-6 py-2.5 bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white border border-rose-400/30 rounded-xl font-bold transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                    >
                      {loading ? (
                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      Restaurar Base de Datos
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Cloud Integration Card (Right) */}
        <div className="bg-[#0E0E15] rounded-2xl overflow-hidden border border-white/[0.08] flex flex-col">
          <div className="px-6 py-4 bg-[#0A0A10] border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-sky-500/12 border border-sky-500/30 flex items-center justify-center shrink-0">
                <Cloud className="w-4 h-4 text-sky-400" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-sm sm:text-base text-white truncate">
                  Sincronización en Nube (S3 / R2)
                </h3>
                <p className="text-[11px] text-slate-400 truncate">
                  Cloudflare R2 · Respaldo remoto silencioso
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
                  onChange={(e) => setR2Config({ ...r2Config, enabled: e.target.checked })}
                />
                <div className="w-11 h-6 bg-[#14141E] border border-white/15 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-violet-600 peer-checked:border-violet-400/40"></div>
              </label>
            </div>
          </div>

          <div className="p-6 flex-1 flex flex-col overflow-y-auto custom-scrollbar min-h-0">
            <div className="flex items-start gap-4 flex-1">
              <div className="w-11 h-11 bg-sky-500/12 border border-sky-500/30 rounded-xl items-center justify-center shrink-0 hidden sm:flex">
                <Server className="w-5 h-5 text-sky-400" />
              </div>
              <div className="flex-1 min-w-0 flex flex-col">
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed mb-6">
                  Configura tus credenciales de Cloudflare R2 o S3 compatible para sincronizar tus respaldos en la nube automáticamente.
                </p>

                <div className="grid grid-cols-1 gap-4 flex-1">
                  <div>
                    <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5 block">
                      Endpoint (URL)
                    </label>
                    <input
                      type="text"
                      value={r2Config.endpoint}
                      onChange={(e) => setR2Config({ ...r2Config, endpoint: e.target.value })}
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
                      onChange={(e) => setR2Config({ ...r2Config, bucketName: e.target.value })}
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
                      onChange={(e) => setR2Config({ ...r2Config, accessKey: e.target.value })}
                      placeholder="Ingresa tu Access Key ID"
                      className="glass-input w-full bg-[#0A0A10] border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-slate-500 text-sm focus:border-violet-500 focus:outline-none transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                      disabled={!r2Config.enabled}
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5 block">
                      Secret Access Key
                    </label>
                    <input
                      type="password"
                      value={r2Config.secretKey}
                      onChange={(e) => setR2Config({ ...r2Config, secretKey: e.target.value })}
                      placeholder="••••••••••••••••••••••••"
                      className="glass-input w-full bg-[#0A0A10] border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-slate-500 text-sm focus:border-violet-500 focus:outline-none transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                      disabled={!r2Config.enabled}
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-3 mt-6 pt-5 border-t border-white/[0.06]">
                  <button
                    onClick={handleTestR2}
                    disabled={!r2Config.enabled || testingR2 || !r2Config.accessKey}
                    className="w-full sm:w-auto px-4 py-2.5 bg-[#14141E] hover:bg-white/[0.08] border border-white/10 text-slate-200 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    {testingR2 ? (
                      <span className="w-4 h-4 border-2 border-slate-400/30 border-t-slate-200 rounded-full animate-spin" />
                    ) : (
                      <Check className="w-4 h-4 text-sky-400" />
                    )}
                    Probar Conexión
                  </button>
                  <button
                    onClick={handleSaveR2}
                    disabled={savingR2}
                    className="w-full sm:flex-1 px-5 py-2.5 bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white border border-violet-400/30 rounded-xl text-sm font-bold transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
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
      </div>
    </div>
  );
}