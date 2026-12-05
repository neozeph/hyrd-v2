import {
  createSession,
  deleteSessionByTokenHash,
  findUserByEmail,
  findValidSessionByTokenHash,
  createUser,
  findUserById,
  deleteUserWithPasswordHash,
} from "./auth.repository.js";
import { AuthServiceError } from "./auth.errors.js";
import { toAuthenticatedUser } from "./auth.mapper.js";
import { hashPassword, verifyPassword } from "./password.js";
import { createSessionToken, hashSessionToken } from "./session-token.js";
import type { LoginInput, RegisterInput } from "./auth.schema.js";
import type { AuthenticatedUser, AuthenticationResult } from "./auth.types.js";

const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

export async function deleteAccount(userId: string, password: string): Promise<void> {
  const user = await findUserById(userId);
  if (user === null) {
    throw new AuthServiceError("INVALID_SESSION", 401, "Your session has expired");
  }
  if (!(await verifyPassword(password, user.passwordHash))) {
    throw new AuthServiceError("INVALID_CREDENTIALS", 403, "Current password is incorrect");
  }
  // The conditional delete prevents deletion with a password changed during verification.
  const result = await deleteUserWithPasswordHash(user.id, user.passwordHash);
  if (result.count !== 1) {
    throw new AuthServiceError("INVALID_CREDENTIALS", 403, "Account changed. Sign in again before deleting it.");
  }
}

interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

async function startSession(user: SessionUser): Promise<AuthenticationResult> {
  const sessionToken = createSessionToken();
  const tokenHash = hashSessionToken(sessionToken);

  const sessionExpiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  await createSession({
    userId: user.id,
    tokenHash,
    expiresAt: sessionExpiresAt,
  });

  return {
    user: toAuthenticatedUser(user),
    sessionToken,
    sessionExpiresAt,
  };
}

export async function registerUser(
  input: RegisterInput,
): Promise<AuthenticationResult> {
  const existingUser = await findUserByEmail(input.email);

  if (existingUser !== null) {
    throw new AuthServiceError(
      "EMAIL_ALREADY_REGISTERED",
      409,
      "An account with this email already exists",
    );
  }

  const passwordHash = await hashPassword(input.password);

  const user = await createUser({
    email: input.email,
    name: input.name,
    passwordHash,
  });

  return startSession(user);
}

export async function loginUser(
  input: LoginInput,
): Promise<AuthenticationResult> {
  const user = await findUserByEmail(input.email);

  if (user === null) {
    throw new AuthServiceError(
      "INVALID_CREDENTIALS",
      401,
      "Invalid email or password",
    );
  }

  const passwordIsValid = await verifyPassword(
    input.password,
    user.passwordHash,
  );

  if (!passwordIsValid) {
    throw new AuthServiceError(
      "INVALID_CREDENTIALS",
      401,
      "Invalid email or password",
    );
  }

  return startSession(user);
}

export async function authenticateSession(
  sessionToken: string,
): Promise<AuthenticatedUser | null> {
  const tokenHash = hashSessionToken(sessionToken);

  const session = await findValidSessionByTokenHash(tokenHash);

  if (session === null) {
    return null;
  }

  return toAuthenticatedUser(session.user);
}

export async function logoutUser(sessionToken: string): Promise<void> {
  const tokenHash = hashSessionToken(sessionToken);

  await deleteSessionByTokenHash(tokenHash);
}
