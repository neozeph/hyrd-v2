import { describe, expect, it } from "vitest";
import { assertTestDatabase } from "./test-database.js";

describe("test database safety", () => {
  it("allows the dedicated local test database", () => {
    expect(() => assertTestDatabase({
      NODE_ENV: "test",
      DATABASE_URL: "postgresql://hyrd:password@localhost:5432/hyrd_test?schema=public",
    })).not.toThrow();
  });

  it.each([
    { NODE_ENV: "development", DATABASE_URL: "postgresql://localhost/hyrd_test" },
    { NODE_ENV: "test", DATABASE_URL: "postgresql://localhost/hyrd" },
    { NODE_ENV: "test", DATABASE_URL: "postgresql://remote.example/hyrd_test" },
    { NODE_ENV: "test", DATABASE_URL: "postgresql://localhost/hyrd_test?host=remote.example" },
    { NODE_ENV: "test", DATABASE_URL: "https://localhost/hyrd_test" },
    { NODE_ENV: "test", DATABASE_URL: "not-a-url" },
    { NODE_ENV: "test" },
  ])("rejects an unsafe or missing test connection %#", (environment) => {
    expect(() => assertTestDatabase(environment)).toThrow(
      "Tests require NODE_ENV=test and a local PostgreSQL database named hyrd_test",
    );
  });
});
