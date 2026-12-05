import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";
import { assertTestDatabase } from "./apps/api/tests/test-database.js";

if (existsSync("apps/api/.env.test")) process.loadEnvFile("apps/api/.env.test");
assertTestDatabase(process.env);

const frontend = "http://127.0.0.1:4173";
const api = "http://127.0.0.1:3100";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: frontend,
    serviceWorkers: "block",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: "node --import tsx scripts/e2e-api.mts",
      url: `${api}/api/ready`,
      reuseExistingServer: false,
      env: {
        NODE_ENV: "test",
        DATABASE_URL: process.env.DATABASE_URL!,
        PORT: "3100",
        CLIENT_ORIGIN: frontend,
        LOG_LEVEL: "silent",
        TRUST_PROXY: "false",
        COOKIE_SAME_SITE: "lax",
        CSRF_SECRET: "fictional-local-browser-test-secret-only",
        ENABLE_API_DOCS: "false",
      },
    },
    {
      command: "npm run dev --workspace=web -- --host 127.0.0.1 --port 4173 --strictPort",
      url: frontend,
      reuseExistingServer: false,
      env: { VITE_API_URL: api },
    },
  ],
});
