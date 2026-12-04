import { FormEvent, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  User,
} from "lucide-react";
import { loginVendedor } from "../api";
import type { SessionData } from "../types";

interface LoginPageProps {
  onSuccess: (session: SessionData) => void;
  notice?: string | null;
}

export default function LoginPage({ onSuccess, notice }: LoginPageProps) {
  const [usuario, setUsuario] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!usuario.trim()) {
      setError("Ingresa tu nombre de usuario.");
      return;
    }
    if (!/^\d{6}$/.test(pin.trim())) {
      setError("El PIN debe tener exactamente 6 dígitos numéricos.");
      return;
    }

    setLoading(true);
    try {
      const session = await loginVendedor(usuario, pin);
      onSuccess(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al iniciar sesión");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-[100dvh] flex flex-col items-center justify-center px-4 py-6 sm:p-8 bg-[#06060A]">
      <div className="w-full max-w-sm sm:max-w-md glass-card rounded-3xl p-6 sm:p-8 flex flex-col gap-5">
        <div className="flex flex-col items-center text-center gap-2.5">
          <div className="w-20 h-20 rounded-full bg-white p-1 border-2 border-violet-500/50 flex items-center justify-center overflow-hidden shadow-[0_0_28px_-6px_rgba(139,92,246,0.55)]">
            <img
              src="/logo-torrefuerte.png"
              alt="Logo Torre Fuerte"
              className="w-full h-full object-contain"
            />
          </div>
          <h1 className="text-xl font-black text-white tracking-tight">Torre Fuerte</h1>
          <p className="text-xs text-slate-400 leading-relaxed max-w-[260px]">
            Consulta rápida de precios y stock para vendedores
          </p>
        </div>

        {notice && (
          <div className="rounded-xl bg-violet-500/15 border border-violet-500/30 px-3.5 py-2.5 text-xs text-violet-200 flex items-start gap-2.5">
            <AlertTriangle size={16} className="shrink-0 mt-0.5 text-violet-400" />
            <span className="leading-relaxed">{notice}</span>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-300 flex items-start gap-2.5">
            <AlertCircle size={16} className="shrink-0 mt-0.5 text-rose-400" />
            <span className="leading-relaxed">{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-slate-300">Usuario</span>
            <div className="relative">
              <User
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
              />
              <input
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                enterKeyHint="next"
                value={usuario}
                onChange={(e) => setUsuario(e.target.value)}
                placeholder="ej. mostrador1"
                className="w-full min-h-[46px] pl-10 pr-3.5 py-2.5 rounded-xl bg-[#0A0A10] border border-white/10 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 focus:outline-none text-base sm:text-sm text-white placeholder:text-slate-500 transition-colors"
              />
            </div>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-slate-300">PIN de 6 dígitos</span>
            <div className="relative">
              <KeyRound
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
              />
              <input
                type={showPin ? "text" : "password"}
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                autoComplete="current-password"
                enterKeyHint="done"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="••••••"
                className="w-full min-h-[46px] pl-10 pr-12 py-2.5 rounded-xl bg-[#0A0A10] border border-white/10 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 focus:outline-none text-base font-mono tracking-[0.3em] text-white placeholder:text-slate-500 placeholder:tracking-widest transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPin((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-2 rounded-lg transition-colors"
                aria-label={showPin ? "Ocultar PIN" : "Mostrar PIN"}
              >
                {showPin ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="mt-1 w-full min-h-[46px] py-3 rounded-xl bg-violet-600 hover:bg-violet-500 active:scale-[0.99] disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-lg shadow-violet-600/20"
          >
            {loading ? (
              <>
                <Loader2 size={18} className="animate-spin" /> Verificando...
              </>
            ) : (
              <>
                <span>Ingresar</span>
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>
      </div>
    </main>
  );
}
