const safetyMessage =
  "Tests require NODE_ENV=test and a local PostgreSQL database named hyrd_test";

export function assertTestDatabase(environment: NodeJS.ProcessEnv): void {
  let databaseUrl: URL;
  try {
    databaseUrl = new URL(environment.DATABASE_URL ?? "");
  } catch {
    throw new Error(safetyMessage);
  }

  if (
    environment.NODE_ENV !== "test" ||
    !["postgresql:", "postgres:"].includes(databaseUrl.protocol) ||
    !["localhost", "127.0.0.1", "[::1]"].includes(databaseUrl.hostname) ||
    databaseUrl.searchParams.has("host") ||
    databaseUrl.pathname !== "/hyrd_test"
  ) {
    throw new Error(safetyMessage);
  }
}

export default function setup(): void {
  assertTestDatabase(process.env);
}
