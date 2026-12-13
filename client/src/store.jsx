import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api } from "./api.js";

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [data, setData] = useState(null);
  const [auth, setAuth] = useState({ required: false, authenticated: true });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const notify = useCallback((message, tone = "success") => {
    setToast({ message, tone, id: Date.now() });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const refresh = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const next = await api("/api/state");
      setData(next);
      setAuth({ required: Boolean(next.auth?.required), authenticated: true });
      setError("");
      return next;
    } catch (requestError) {
      if (requestError.status === 401) {
        setAuth({ required: true, authenticated: false });
        setError("");
      } else {
        setError(requestError.message || "加载失败");
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = useCallback(
    async (code) => {
      await api("/api/auth/login", { method: "POST", body: { code } });
      await refresh();
    },
    [refresh],
  );

  const logout = useCallback(async () => {
    await api("/api/auth/logout", { method: "POST" });
    setAuth({ required: true, authenticated: false });
    setData(null);
  }, []);

  return (
    <AppContext.Provider
      value={{
        data,
        setData,
        loading,
        error,
        refresh,
        auth,
        login,
        logout,
        toast,
        notify,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp 必须在 AppProvider 内使用");
  return value;
}
