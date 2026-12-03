import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { openUrl } from "@tauri-apps/plugin-opener";
import {
  ShieldCheck,
  Store,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { api } from "../api/tauri";
import torrelogo from "../assets/torre.png";

export default function Login() {
  const navigate = useNavigate();
  const passwordInputRef = useRef<HTMLInputElement>(null);
  const [usuario, setUsuario] = useState("administrador");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSelectPerfil = (perfil: "administrador" | "vendedor") => {
    setUsuario(perfil);
    setError("");
    passwordInputRef.current?.focus();
  };

  const handleOpenInsolus = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    openUrl("https://insolus.vercel.app/").catch(() => {
      window.open("https://insolus.vercel.app/", "_blank", "noopener,noreferrer");
    });
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await api.login(usuario, password);

      if (response.success && response.user) {
        localStorage.setItem("user", JSON.stringify(response.user));

        api.crearRespaldo("auto").catch((err) => {
          console.error("Error creating automatic backup:", err);
        });

        const ruta =
          response.user.rol === "admin"
            ? "/admin/dashboard"
            : "/vendedor/dashboard";

        navigate(ruta);
      } else {
        setError(response.message || "Usuario o contraseña incorrectos");
      }
    } catch (err: any) {
      console.error("Login error:", err);
      const errorMsg =
        err instanceof Error
          ? err.message
          : typeof err === "string"
            ? err
            : "Error de conexión con el sistema";
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-3 sm:p-6 bg-[#07070B]">
      <div className="w-full max-w-[900px] bg-[#0E0E15] rounded-2xl overflow-hidden border border-white/12 shadow-2xl">
        {/* Línea superior de acento de marca */}
        <div className="h-1 w-full bg-violet-600" />

        <div className="flex flex-col md:flex-row md:min-h-[520px]">
          {/* Panel Izquierdo: Identidad de Marca */}
          <div className="md:w-[43%] bg-[#0A0A10] border-b md:border-b-0 md:border-r border-white/[0.08] flex flex-col items-center justify-center px-6 py-7 sm:p-10">
            <div className="text-center flex flex-col items-center">
              <div className="w-28 sm:w-40 md:w-44 mb-4 p-2 rounded-2xl bg-white/[0.02] border border-white/[0.06]">
                <img
                  src={torrelogo}
                  alt="Logo Torre Fuerte"
                  className="w-full h-auto object-contain"
                />
              </div>

              <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-violet-300 bg-violet-500/15 border border-violet-500/30 px-3 py-1 rounded-full mb-2.5">
                Punto de Venta
              </span>

              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                Torre Fuerte
              </h1>
              <p className="text-slate-400 text-xs sm:text-sm mt-1.5 max-w-[240px] leading-relaxed">
                Sistema integral de punto de venta, inventario y control de caja.
              </p>
            </div>
          </div>

          {/* Panel Derecho: Formulario de Acceso */}
          <div className="flex-1 flex flex-col justify-center p-6 sm:p-8 md:p-11 bg-[#0E0E15]">
            <div className="mb-6 sm:mb-8">
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                Iniciar sesión
              </h2>
              <p className="text-slate-400 text-xs sm:text-sm mt-1">
                Selecciona tu perfil e ingresa tu contraseña para continuar.
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-5 sm:space-y-6">
              {error && (
                <div className="p-3.5 bg-rose-500/12 border border-rose-500/30 rounded-xl flex items-center gap-2.5 text-rose-300 text-xs sm:text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{error}</span>
                </div>
              )}

              {/* Selector de Perfil */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  Perfil de acceso
                </label>
                <div className="grid grid-cols-2 gap-1.5 bg-[#0A0A10] p-1.5 rounded-xl border border-white/10">
                  <button
                    type="button"
                    onClick={() => handleSelectPerfil("administrador")}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold transition-colors ${
                      usuario === "administrador"
                        ? "bg-white text-[#0A0A10]"
                        : "text-slate-400 hover:text-white hover:bg-white/[0.04]"
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span className="truncate">Administrador</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectPerfil("vendedor")}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold transition-colors ${
                      usuario === "vendedor"
                        ? "bg-white text-[#0A0A10]"
                        : "text-slate-400 hover:text-white hover:bg-white/[0.04]"
                    }`}
                  >
                    <Store className="w-4 h-4 shrink-0" />
                    <span className="truncate">Vendedor</span>
                  </button>
                </div>
              </div>

              {/* Contraseña */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  Contraseña
                </label>
                <div className="flex group rounded-xl focus-within:ring-2 focus-within:ring-violet-500/20">
                  <span className="flex items-center justify-center w-11 sm:w-12 bg-[#0A0A10] border border-r-0 border-white/10 rounded-l-xl text-slate-500 group-focus-within:border-violet-500 group-focus-within:text-violet-400 transition-colors">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input
                    ref={passwordInputRef}
                    autoFocus
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError("");
                    }}
                    placeholder="Ingresa tu contraseña"
                    required
                    className="flex-1 min-w-0 px-3 sm:px-4 py-3 sm:py-3.5 bg-[#0A0A10] border-y border-white/10 text-white text-sm placeholder-slate-500 focus:border-violet-500 outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={
                      showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                    }
                    className="flex items-center justify-center w-11 sm:w-12 bg-[#0A0A10] border border-l-0 border-white/10 rounded-r-xl text-slate-500 hover:text-white group-focus-within:border-violet-500 transition-colors"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 mt-1 bg-violet-600 hover:bg-violet-500 active:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold uppercase tracking-wider rounded-xl border border-violet-400/25 transition-colors flex items-center justify-center gap-2.5"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Ingresando...
                  </>
                ) : (
                  <>
                    <span>Ingresar al Sistema</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Footer Marca */}
            <div className="flex items-center justify-center mt-8 sm:mt-10 pt-5 border-t border-white/[0.07]">
              <a
                href="https://insolus.vercel.app/"
                onClick={handleOpenInsolus}
                rel="noopener noreferrer"
                className="flex items-center gap-3 group bg-white/[0.02] hover:bg-white/[0.05] px-4 py-2 rounded-xl border border-white/[0.07] transition-colors"
              >
                <p className="uppercase tracking-[0.2em] text-[10px] text-slate-500 group-hover:text-violet-300 transition-colors">
                  Powered By
                </p>
                <img
                  src="/insolus.png"
                  alt="Insolus"
                  className="h-8 sm:h-9 w-auto opacity-70 group-hover:opacity-100 transition-opacity"
                />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
