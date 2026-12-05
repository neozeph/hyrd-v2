import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { ApiError } from "../lib/api-error";
import { applicationQueryKeys } from "../lib/application-queries";
import {
  getCurrentUserRequest,
  deleteAccountRequest,
  loginRequest,
  logoutRequest,
  registerRequest,
} from "../lib/auth-api";
import { queryClient } from "../lib/query-client";
import type {
  AuthenticatedUser,
  DeleteAccountRequest,
  LoginRequest,
  RegisterRequest,
} from "../types/auth";
import { AuthContext } from "./auth-context-value";
import type { AuthContextValue } from "./auth-context-value";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<AuthenticatedUser | null>(null);
  const currentUser = useRef<AuthenticatedUser | null>(null);
  const setUser = useCallback((value: AuthenticatedUser | null) => {
    currentUser.current = value;
    setUserState(value);
  }, []);
  const [isLoading, setIsLoading] = useState(true);

  const restoreSession = useCallback(async () => {
    setIsLoading(true);

    try {
      const response = await getCurrentUserRequest();
      setUser(response.user);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setUser(null);
        queryClient.removeQueries({ queryKey: applicationQueryKeys.all });
        return;
      }

      setUser(null);
      queryClient.removeQueries({ queryKey: applicationQueryKeys.all });
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [setUser]);

  useEffect(() => {
    let isActive = true;

    async function initializeSession() {
      try {
        const response = await getCurrentUserRequest();
        if (isActive) setUser(response.user);
      } catch {
        if (isActive) {
          setUser(null);
          queryClient.removeQueries({ queryKey: applicationQueryKeys.all });
        }
      } finally {
        if (isActive) setIsLoading(false);
      }
    }

    void initializeSession();

    return () => {
      isActive = false;
    };
  }, [setUser]);

  const login = useCallback(async (input: LoginRequest) => {
    const response = await loginRequest(input);
    setUser(response.user);
  }, [setUser]);

  const register = useCallback(async (input: RegisterRequest) => {
    const response = await registerRequest(input);
    setUser(response.user);
  }, [setUser]);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) {
        throw error;
      }
    } finally {
      setUser(null);
      queryClient.removeQueries({ queryKey: applicationQueryKeys.all });
    }
  }, [setUser]);

  const deleteAccount = useCallback(async (input: DeleteAccountRequest) => {
    const ownerId = currentUser.current?.id;
    if (ownerId === undefined) throw new Error("Sign in before deleting your account.");
    try {
      await deleteAccountRequest(input);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401 && currentUser.current?.id === ownerId) {
        setUser(null);
        queryClient.removeQueries({ queryKey: applicationQueryKeys.all });
      }
      throw error;
    }
    if (currentUser.current?.id !== ownerId) return false;
    setUser(null);
    queryClient.removeQueries({ queryKey: applicationQueryKeys.all });
    return true;
  }, [setUser]);

  const value = useMemo<AuthContextValue>(
    () => ({
      isAuthenticated: user !== null,
      deleteAccount,
      isLoading,
      login,
      logout,
      register,
      restoreSession,
      user,
    }),
    [deleteAccount, isLoading, login, logout, register, restoreSession, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
