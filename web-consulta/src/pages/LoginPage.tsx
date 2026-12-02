import { FormEvent, useState } from "react";
import { Eye, EyeOff, KeyRound, Loader2, ShieldCheck, User } from "lucide-react";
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
    <main className="min-h-screen flex flex-col items-center justify-center p-5 bg-[#06060A]">
      <div className="w-full max-w-sm glass-card rounded-3xl p-6 sm:p-7 flex flex-col gap-5">
        <div className="flex flex-col items-center text-center gap-2">
          <div className="w-14 h-14 rounded-2xl bg-violet-600/20 border border-violet-500/35 flex items-center justify-center text-violet-300">
            <ShieldCheck size={28} />
          </div>
          <h1 className="text-xl font-black text-white tracking-tight">Torre Fuerte</h1>
          <p className="text-xs text-slate-400">
            Consulta rápida de precios y stock para vendedores
          </p>
        </div>

        {notice && (
          <div className="rounded-xl bg-amber-500/12 border border-amber-500/30 px-3.5 py-2.5 text-xs text-amber-300">
            {notice}
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-rose-500/12 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-slate-300">Usuario</span>
            <div className="relative">
              <User
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                value={usuario}
                onChange={(e) => setUsuario(e.target.value)}
                placeholder="ej. mostrador1"
                className="w-full pl-10 pr-3.5 py-3 rounded-xl bg-[#0A0A10] border border-white/10 focus:border-violet-500 focus:outline-none text-sm text-white placeholder:text-slate-500"
              />
            </div>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-slate-300">PIN de 6 dígitos</span>
            <div className="relative">
              <KeyRound
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                type={showPin ? "text" : "password"}
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                autoComplete="current-password"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="••••••"
                className="w-full pl-10 pr-11 py-3 rounded-xl bg-[#0A0A10] border border-white/10 focus:border-violet-500 focus:outline-none text-base font-mono tracking-[0.3em] text-white placeholder:text-slate-500 placeholder:tracking-widest"
              />
              <button
                type="button"
                onClick={() => setShowPin((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-1"
                aria-label={showPin ? "Ocultar PIN" : "Mostrar PIN"}
              >
                {showPin ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="mt-1 w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 active:scale-[0.99] disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all"
          >
            {loading ? (
              <>
                <Loader2 size={18} className="animate-spin" /> Verificando...
              </>
            ) : (
              "Ingresar"
            )}
          </button>
        </form>
      </div>
    </main>
  );
}

