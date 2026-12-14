import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api } from "./api.js";

const AppContext = createContext(null);

const INITIAL_AUTH = {
  required: true,
  authenticated: false,
  user: null,
  allowRegister: true,
  inviteRequired: false,
  accessCodeEnabled: false,
  hasLegacyData: false,
  legacyProfileName: "",
  userCount: 0,
};

export function AppProvider({ children }) {
  const [data, setData] = useState(null);
  const [auth, setAuth] = useState(INITIAL_AUTH);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const notify = useCallback((message, tone = "success") => {
    setToast({ message, tone, id: Date.now() });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const fetchAuthStatus = useCallback(async () => {
    try {
      const status = await api("/api/auth/status");
      setAuth((prev) => ({ ...prev, ...status }));
      return status;
    } catch {
      return null;
    }
  }, []);

  const refresh = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      try {
        const next = await api("/api/state");
        setData(next);
        setAuth((prev) => ({
          ...prev,
          required: Boolean(next.auth?.required),
          authenticated: true,
          user: next.auth?.user || null,
        }));
        setError("");
        return next;
      } catch (requestError) {
        if (requestError.status === 401) {
          const status = await fetchAuthStatus();
          if (!status) {
            setAuth((prev) => ({ ...prev, required: true, authenticated: false, user: null }));
          }
          setError("");
        } else {
          setError(requestError.message || "加载失败");
        }
        return null;
      } finally {
        setLoading(false);
      }
    },
    [fetchAuthStatus],
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = useCallback(
    async (payload) => {
      const body = typeof payload === "string" ? { code: payload } : payload;
      await api("/api/auth/login", { method: "POST", body });
      await refresh();
    },
    [refresh],
  );

  const register = useCallback(
    async (payload) => {
      await api("/api/auth/register", { method: "POST", body: payload });
      await refresh();
    },
    [refresh],
  );

  const changePassword = useCallback(async ({ currentPassword, newPassword }) => {
    return api("/api/auth/password", {
      method: "POST",
      body: { currentPassword, newPassword },
    });
  }, []);

  const logout = useCallback(async () => {
    await api("/api/auth/logout", { method: "POST" });
    setData(null);
    const status = await fetchAuthStatus();
    if (!status) {
      setAuth((prev) => ({ ...prev, required: true, authenticated: false, user: null }));
    }
  }, [fetchAuthStatus]);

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
        register,
        changePassword,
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
