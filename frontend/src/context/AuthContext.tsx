import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  api,
  ApiError,
  getStoredToken,
  setStoredToken,
  setUnauthorizedListener,
} from "../lib/api";
import type {
  CurrentSessionInfo,
  LoginPayload,
  RegisterPayload,
  User,
} from "../types/api";

interface AuthContextValue {
  user: User | null;
  session: CurrentSessionInfo | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  sessionExpiredMessage: string | null;
  clearSessionExpiredMessage: () => void;
  login: (payload: LoginPayload) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  clearLocalSession: (reason?: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<CurrentSessionInfo | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(
    () => Boolean(getStoredToken())
  );
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<
    string | null
  >(null);

  const clearLocalSession = useCallback((reason?: string) => {
    setStoredToken(null);
    setUser(null);
    setSession(null);
    if (reason) {
      setSessionExpiredMessage(reason);
    }
  }, []);

  const clearSessionExpiredMessage = useCallback(() => {
    setSessionExpiredMessage(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setSession(null);
      setIsLoading(false);
      return;
    }

    try {
      const response = await api.auth.me();
      setUser({ ...response.data, role: response.data.role || "user" });
      setSession(response.session);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        clearLocalSession("Your session has ended. Please sign in again.");
      }
    } finally {
      setIsLoading(false);
    }
  }, [clearLocalSession]);

  // Listen for 401 responses on authenticated API requests (e.g. session revoked by admin)
  useEffect(() => {
    setUnauthorizedListener(() => {
      clearLocalSession("Your session has ended. Please sign in again.");
    });
    return () => {
      setUnauthorizedListener(null);
    };
  }, [clearLocalSession]);

  // Restore session on initial load
  useEffect(() => {
    if (getStoredToken()) {
      void refreshUser();
    } else {
      setIsLoading(false);
    }
  }, [refreshUser]);

  // Re-verify active session when returning to this tab
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible" && getStoredToken()) {
        void refreshUser();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [refreshUser]);

  const login = useCallback(async (payload: LoginPayload): Promise<User> => {
    const response = await api.auth.login(payload);
    setStoredToken(response.token);
    setSessionExpiredMessage(null);
    const nextUser: User = {
      ...response.data,
      role: response.data.role || "user",
    };
    setUser(nextUser);
    try {
      const me = await api.auth.me();
      setSession(me.session);
      setUser({ ...me.data, role: me.data.role || "user" });
      return { ...me.data, role: me.data.role || "user" };
    } catch {
      return nextUser;
    }
  }, []);

  const register = useCallback(
    async (payload: RegisterPayload): Promise<User> => {
      const response = await api.auth.register(payload);
      setStoredToken(response.token);
      setSessionExpiredMessage(null);
      const nextUser: User = {
        ...response.data,
        role: response.data.role || "user",
      };
      setUser(nextUser);
      try {
        const me = await api.auth.me();
        setSession(me.session);
        setUser({ ...me.data, role: me.data.role || "user" });
        return { ...me.data, role: me.data.role || "user" };
      } catch {
        return nextUser;
      }
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      if (getStoredToken()) {
        await api.auth.logout();
      }
    } catch {
      // Clear local session even if the server already revoked it
    } finally {
      clearLocalSession();
    }
  }, [clearLocalSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      isLoading,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === "admin",
      sessionExpiredMessage,
      clearSessionExpiredMessage,
      login,
      register,
      logout,
      refreshUser,
      clearLocalSession,
    }),
    [
      user,
      session,
      isLoading,
      sessionExpiredMessage,
      clearSessionExpiredMessage,
      login,
      register,
      logout,
      refreshUser,
      clearLocalSession,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return ctx;
};
