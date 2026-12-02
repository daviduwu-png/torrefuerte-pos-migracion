import { useCallback, useState } from "react";
import { loadSession } from "./api";
import BuscadorPage from "./pages/BuscadorPage";
import LoginPage from "./pages/LoginPage";
import type { SessionData } from "./types";

export default function App() {
  const [session, setSession] = useState<SessionData | null>(() => loadSession());
  const [notice, setNotice] = useState<string | null>(null);

  const handleLoginSuccess = useCallback((newSession: SessionData) => {
    setNotice(null);
    setSession(newSession);
  }, []);

  const handleLogout = useCallback((msg?: string) => {
    setSession(null);
    setNotice(msg || null);
  }, []);

  if (!session) {
    return <LoginPage onSuccess={handleLoginSuccess} notice={notice} />;
  }

  return <BuscadorPage session={session} onLogout={handleLogout} />;
}

