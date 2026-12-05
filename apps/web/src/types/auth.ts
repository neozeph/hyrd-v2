export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string | null;
  createdAt: string;
}

export interface AuthResponse {
  user: AuthenticatedUser;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface DeleteAccountRequest {
  password: string;
  confirmation: "DELETE";
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
}
