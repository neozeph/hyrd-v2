import { assertTestDatabase } from "../apps/api/tests/test-database.js";

assertTestDatabase(process.env);
const { app } = await import("../apps/api/src/app.js");
const { prisma } = await import("../apps/api/src/lib/prisma.js");
const server = app.listen(Number(process.env.PORT), "127.0.0.1");

function shutdown(): void {
  server.close(() => { void prisma.$disconnect().finally(() => process.exit(0)); });
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
