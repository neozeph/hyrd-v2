import { createContext } from "react";

import type {
  AuthenticatedUser,
  DeleteAccountRequest,
  LoginRequest,
  RegisterRequest,
} from "../types/auth";

export type AuthContextValue = {
  deleteAccount: (input: DeleteAccountRequest) => Promise<boolean>;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (input: LoginRequest) => Promise<void>;
  logout: () => Promise<void>;
  register: (input: RegisterRequest) => Promise<void>;
  restoreSession: () => Promise<void>;
  user: AuthenticatedUser | null;
};

export const AuthContext = createContext<AuthContextValue | null>(null);
