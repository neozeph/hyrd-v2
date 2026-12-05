import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { app } from "../src/app.js";
import { resetApplications } from "../src/modules/applications/application.repository.js";
import { resetRateLimiters } from "../src/middleware/rate-limit.js";

const nonexistentApplicationId = "00000000-0000-4000-8000-000000000000";

const TEST_EMAIL = "applications-test@hyrd.dev";

const SECOND_USER_EMAIL = "applications-isolation-test@hyrd.dev";

const STATS_USER_EMAIL = "applications-stats-isolation-test@hyrd.dev";

const TEST_PASSWORD = "StrongPassword123!";

let agent: ReturnType<typeof request.agent>;

async function getCsrfToken(testAgent: ReturnType<typeof request.agent>) {
  const response = await testAgent.get("/api/auth/csrf").expect(200);
  return response.body.csrfToken as string;
}

function attachCsrfToUnsafeRequests(
  testAgent: ReturnType<typeof request.agent>,
  csrfToken: string,
) {
  const unsafeMethods = ["delete", "patch", "post", "put"] as const;

  for (const method of unsafeMethods) {
    const originalMethod = testAgent[method].bind(testAgent);
    testAgent[method] = ((url: string) =>
      originalMethod(url).set("X-CSRF-Token", csrfToken)) as typeof testAgent[typeof method];
  }
}

async function removeTestUsers() {
  await prisma.user.deleteMany({
    where: {
      email: {
        in: [TEST_EMAIL, SECOND_USER_EMAIL, STATS_USER_EMAIL, "foreign-export@hyrd.dev"],
      },
    },
  });
}

describe("Applications API", () => {
  beforeAll(async () => {
    await resetApplications();
    await removeTestUsers();

    agent = request.agent(app);
    attachCsrfToUnsafeRequests(agent, await getCsrfToken(agent));

    await agent
      .post("/api/auth/register")
      .send({
        name: "Application Tester",
        email: TEST_EMAIL,
        password: TEST_PASSWORD,
      })
      .expect(201);
    attachCsrfToUnsafeRequests(agent, await getCsrfToken(agent));
  });

  beforeEach(async () => {
    resetRateLimiters();
    await resetApplications();
  });

  afterAll(async () => {
    await resetApplications();
    await removeTestUsers();
  });

  async function deletionAccount() {
    const client = request.agent(app);
    const email = `delete-${crypto.randomUUID()}@example.com`;
    const csrf = await getCsrfToken(client);
    const registered = await client.post("/api/auth/register").set("X-CSRF-Token", csrf)
      .send({ name: "Deletion Tester", email, password: TEST_PASSWORD }).expect(201);
    return { client, id: registered.body.user.id as string, token: await getCsrfToken(client), email };
  }

  it("deletes only the reauthenticated account, cascading applications and every session", async () => {
    const owner = await deletionAccount();
    try {
      const otherSession = request.agent(app);
      const otherToken = await getCsrfToken(otherSession);
      await otherSession.post("/api/auth/login").set("X-CSRF-Token", otherToken)
        .send({ email: owner.email, password: TEST_PASSWORD }).expect(200);
      const foreign = await prisma.user.findUniqueOrThrow({ where: { email: TEST_EMAIL } });
      const foreignApplication = await prisma.jobApplication.create({ data: { userId: foreign.id, company: "Keep me", position: "Engineer" } });
      await prisma.jobApplication.create({ data: { userId: owner.id, company: "Delete me", position: "Engineer" } });
      expect(await prisma.session.count({ where: { userId: owner.id } })).toBe(2);
      const response = await owner.client.delete("/api/auth/account").set("X-CSRF-Token", owner.token)
        .send({ password: TEST_PASSWORD, confirmation: "DELETE" }).expect(204);
      const cookies = response.headers["set-cookie"] as unknown as string[];
      expect(cookies.some((cookie) => cookie.startsWith("hyrd_session=;") && cookie.includes("Expires=Thu, 01 Jan 1970"))).toBe(true);
      expect(cookies.some((cookie) => cookie.startsWith("hyrd_csrf=;") && cookie.includes("Expires=Thu, 01 Jan 1970"))).toBe(true);
      expect(await prisma.user.findUnique({ where: { id: owner.id } })).toBeNull();
      expect(await prisma.jobApplication.count({ where: { userId: owner.id } })).toBe(0);
      expect(await prisma.session.count({ where: { userId: owner.id } })).toBe(0);
      await otherSession.get("/api/auth/me").expect(401);
      await agent.get("/api/auth/me").expect(200);
      expect(await prisma.jobApplication.findUnique({ where: { id: foreignApplication.id } })).not.toBeNull();
    } finally { await prisma.user.deleteMany({ where: { id: owner.id } }); }
  });

  it("preserves the account and session for wrong passwords, invalid bodies, CSRF, and foreign origins", async () => {
    const owner = await deletionAccount();
    try {
      const body = { password: TEST_PASSWORD, confirmation: "DELETE" };
      await owner.client.delete("/api/auth/account").send(body).expect(403);
      await owner.client.delete("/api/auth/account").set("X-CSRF-Token", owner.token).set("Origin", "https://foreign.example").send(body).expect(403);
      for (const invalid of [{ password: TEST_PASSWORD }, { ...body, confirmation: "delete" }, { ...body, userId: "foreign" }, { ...body, password: "x".repeat(129) }]) {
        await owner.client.delete("/api/auth/account").set("X-CSRF-Token", owner.token).send(invalid).expect(400);
      }
      await owner.client.delete("/api/auth/account").set("X-CSRF-Token", owner.token)
        .send({ ...body, password: "WrongPassword123!" }).expect(403);
      await owner.client.get("/api/auth/me").expect(200);
      expect(await prisma.user.findUnique({ where: { id: owner.id } })).not.toBeNull();
    } finally { await prisma.user.deleteMany({ where: { id: owner.id } }); }
  });

  it("rate limits password attempts and rejects an expired session", async () => {
    const owner = await deletionAccount();
    try {
      for (let index = 0; index < 5; index++) {
        await owner.client.delete("/api/auth/account").set("X-CSRF-Token", owner.token)
          .send({ password: "WrongPassword123!", confirmation: "DELETE" }).expect(403);
      }
      await owner.client.delete("/api/auth/account").set("X-CSRF-Token", owner.token)
        .send({ password: TEST_PASSWORD, confirmation: "DELETE" }).expect(429);
      resetRateLimiters();
      await prisma.session.updateMany({ where: { userId: owner.id }, data: { expiresAt: new Date(0) } });
      await owner.client.delete("/api/auth/account").set("X-CSRF-Token", owner.token)
        .send({ password: TEST_PASSWORD, confirmation: "DELETE" }).expect(401);
      expect(await prisma.user.findUnique({ where: { id: owner.id } })).not.toBeNull();
    } finally { await prisma.user.deleteMany({ where: { id: owner.id } }); }
  });

  it("persists, exports, reschedules, and clears follow-up fields without changing other fields", async () => {
    const created = await agent.post("/api/applications").send({
      company: "Follow-up fixture", position: "Engineer", nextAction: "Email recruiter", followUpDate: "2026-12-05",
    }).expect(201);
    const id = created.body.id as string;
    expect(created.body).toMatchObject({ nextAction: "Email recruiter", followUpDate: "2026-12-05" });
    await agent.patch(`/api/applications/${id}`).send({ notes: "Preserve follow-up" }).expect(200);
    expect((await agent.get(`/api/applications/${id}`).expect(200)).body)
      .toMatchObject({ nextAction: "Email recruiter", followUpDate: "2026-12-05" });
    expect((await agent.get("/api/applications/export").expect(200)).body.applications)
      .toContainEqual(expect.objectContaining({ id, nextAction: "Email recruiter", followUpDate: "2026-12-05" }));
    const moved = await agent.patch(`/api/applications/${id}`).send({ followUpDate: "2026-12-10" }).expect(200);
    expect(moved.body).toMatchObject({ nextAction: "Email recruiter", followUpDate: "2026-12-10" });
    const cleared = await agent.patch(`/api/applications/${id}`).send({ nextAction: null, followUpDate: null }).expect(200);
    expect(cleared.body).not.toHaveProperty("nextAction");
    expect(cleared.body).not.toHaveProperty("followUpDate");
    expect(cleared.body.notes).toBe("Preserve follow-up");
  });

  it("filters the complete owned due queue before pagination and excludes future/undated items", async () => {
    const foreign = await deletionAccount();
    try {
      const yesterday = await agent.post("/api/applications").send({ company: "Yesterday", position: "Engineer", followUpDate: "2026-12-04" }).expect(201);
      const today = await agent.post("/api/applications").send({ company: "Today", position: "Engineer", followUpDate: "2026-12-05" }).expect(201);
      await agent.post("/api/applications").send({ company: "Future", position: "Engineer", followUpDate: "2026-12-06" }).expect(201);
      await agent.post("/api/applications").send({ company: "Undated", position: "Engineer" }).expect(201);
      await foreign.client.post("/api/applications").set("X-CSRF-Token", foreign.token)
        .send({ company: "Hidden", position: "Engineer", followUpDate: "2026-12-01" }).expect(201);
      const query = "/api/applications?followUp=due&today=2026-12-05&sortBy=followUpDate&sortOrder=asc&limit=1";
      const first = await agent.get(query).expect(200);
      expect(first.body.pagination).toMatchObject({ total: 2, totalPages: 2 });
      expect(first.body.data.map((item: { id: string }) => item.id)).toEqual([yesterday.body.id]);
      expect((await agent.get(`${query}&page=2`).expect(200)).body.data.map((item: { id: string }) => item.id)).toEqual([today.body.id]);
      await foreign.client.get(`/api/applications/${today.body.id}`).expect(404);
      await foreign.client.patch(`/api/applications/${today.body.id}`).set("X-CSRF-Token", foreign.token)
        .send({ nextAction: "Foreign write", followUpDate: null }).expect(404);
      expect((await agent.get(`/api/applications/${today.body.id}`).expect(200)).body.followUpDate).toBe("2026-12-05");
      for (const invalid of ["followUp=due", "today=2026-12-05", "followUp=due&today=2026-02-29", "followUp=due&today=2026-12-05&userId=foreign"]) {
        await agent.get(`/api/applications?${invalid}`).expect(400);
      }
    } finally { await prisma.user.deleteMany({ where: { id: foreign.id } }); }
  });

  it("captures pasted descriptions, preserves source metadata, omits long list text, and exports deadlines", async () => {
    const jobDescription = "  Build accessible tools.\n\n<script>literal text</script> 界  ";
    const before = Date.now();
    const created = await agent.post("/api/applications").send({
      company: "Snapshot fixture", position: "Engineer", jobDescription,
      jobUrl: "https://example.com/current", jobDescriptionSourceUrl: "https://example.com/original",
      applicationDeadline: "2028-02-29",
    }).expect(201);
    const id = created.body.id as string;
    const capturedAt = created.body.jobDescriptionCapturedAt as string;
    expect(Date.parse(capturedAt)).toBeGreaterThanOrEqual(before);
    expect(Date.parse(capturedAt)).toBeLessThanOrEqual(Date.now());
    expect(created.body).toMatchObject({ jobDescription, jobDescriptionSourceUrl: "https://example.com/original", applicationDeadline: "2028-02-29" });
    const updated = await agent.patch(`/api/applications/${id}`).send({ jobUrl: "https://example.com/new", notes: "Unrelated edit" }).expect(200);
    expect(updated.body).toMatchObject({ jobDescription, jobDescriptionCapturedAt: capturedAt, jobDescriptionSourceUrl: "https://example.com/original" });
    expect((await agent.get("/api/applications").expect(200)).body.data[0]).not.toHaveProperty("jobDescription");
    expect((await agent.get("/api/applications/export").expect(200)).body.applications)
      .toContainEqual(expect.objectContaining({ id, jobDescription, jobDescriptionCapturedAt: capturedAt, jobDescriptionSourceUrl: "https://example.com/original", applicationDeadline: "2028-02-29" }));
    const replacement = await agent.patch(`/api/applications/${id}`).send({ jobDescription: "Replacement text" }).expect(200);
    expect(replacement.body.jobDescription).toBe("Replacement text");
    expect(Date.parse(replacement.body.jobDescriptionCapturedAt)).toBeGreaterThanOrEqual(Date.parse(capturedAt));
    expect(replacement.body).not.toHaveProperty("jobDescriptionSourceUrl");
    const cleared = await agent.patch(`/api/applications/${id}`).send({ jobDescription: null, applicationDeadline: null }).expect(200);
    for (const field of ["jobDescription", "jobDescriptionSourceUrl", "jobDescriptionCapturedAt", "applicationDeadline"]) {
      expect(cleared.body).not.toHaveProperty(field);
    }
    expect(cleared.body.notes).toBe("Unrelated edit");
  });

  it("round-trips Unicode snapshots at the advertised description and source limits", async () => {
    const prefix = "https://example.com/";
    const source = prefix + "😀".repeat(2000 - prefix.length);
    const description = "😀".repeat(20000);
    const created = await agent.post("/api/applications").send({ company: "Unicode fixture", position: "Engineer", jobDescription: description, jobDescriptionSourceUrl: source }).expect(201);
    expect(created.body.jobDescription).toBe(description);
    expect(created.body.jobDescriptionSourceUrl).toBe(source);
    await agent.patch(`/api/applications/${created.body.id}`).send({ jobDescription: `${description}😀` }).expect(400);
    await agent.patch(`/api/applications/${created.body.id}`).send({ jobDescription: "Replacement", jobDescriptionSourceUrl: `${source}😀` }).expect(400);
  });

  it("rejects foreign snapshot access and invalid writes without changing saved descriptions", async () => {
    const foreign = await deletionAccount();
    try {
      const created = await agent.post("/api/applications").send({ company: "Private snapshot", position: "Engineer", jobDescription: "Private fictional text", applicationDeadline: "2026-12-05" }).expect(201);
      const id = created.body.id as string;
      await foreign.client.get(`/api/applications/${id}`).expect(404);
      await foreign.client.patch(`/api/applications/${id}`).set("X-CSRF-Token", foreign.token)
        .send({ jobDescription: "Foreign edit", applicationDeadline: null }).expect(404);
      expect((await foreign.client.get("/api/applications/export").expect(200)).body.applications).toEqual([]);
      for (const invalid of [
        { jobDescription: "x".repeat(20001) }, { applicationDeadline: "2026-04-31" },
        { jobDescription: "Replacement", jobDescriptionSourceUrl: "ftp://example.com/job" },
        { jobDescriptionCapturedAt: "2026-01-01T00:00:00Z" },
      ]) {
        await agent.patch(`/api/applications/${id}`).send(invalid).expect(400);
      }
      expect((await agent.get(`/api/applications/${id}`).expect(200)).body)
        .toMatchObject({ jobDescription: "Private fictional text", applicationDeadline: "2026-12-05" });
    } finally { await prisma.user.deleteMany({ where: { id: foreign.id } }); }
  });

  it("rejects unauthenticated requests", async () => {
    const response = await request(app).get("/api/applications");

    expect(response.status).toBe(401);

    expect(response.body).toEqual({
      error: "Authentication required",
    });
  });

  it("requires authentication to export applications", async () => {
    await request(app).get("/api/applications/export").expect(401);
  });

  it("exports an empty versioned document with private download headers", async () => {
    const response = await agent.get("/api/applications/export").expect(200);
    expect(response.body).toEqual({
      schemaVersion: 1,
      exportedAt: expect.any(String),
      applications: [],
    });
    expect(Number.isNaN(Date.parse(response.body.exportedAt))).toBe(false);
    expect(response.headers["cache-control"]).toBe("private, no-store");
    expect(response.headers["content-disposition"]).toMatch(/^attachment; filename="hyrd-applications-\d{4}-\d{2}-\d{2}\.json"$/);
    expect(response.headers["content-type"]).toContain("application/json");
  });

  it("exports every owned field beyond one page without other users or auth fields", async () => {
    const owner = await prisma.user.findUniqueOrThrow({ where: { email: TEST_EMAIL } });
    const foreign = await prisma.user.create({ data: {
      name: "Foreign Export Tester", email: "foreign-export@hyrd.dev", passwordHash: "fixture-secret-not-for-export",
    } });
    try {
      await prisma.jobApplication.createMany({ data: Array.from({ length: 101 }, (_, index) => ({
        userId: owner.id, company: `Export ${index}`, position: "Engineer", status: "interview" as const,
        location: "Remote", notes: "Private application notes", jobUrl: "https://example.com/job",
        appliedAt: new Date("2026-12-01T00:00:00.000Z"),
      })) });
      await prisma.jobApplication.create({ data: { userId: foreign.id, company: "Foreign company", position: "Hidden" } });
      const response = await agent.get("/api/applications/export").expect(200);
      expect(response.body.applications).toHaveLength(101);
      expect(new Set(response.body.applications.map((item: { id: string }) => item.id)).size).toBe(101);
      for (const item of response.body.applications) {
        expect(Object.keys(item).sort()).toEqual([
          "id", "company", "position", "status", "location", "notes", "jobUrl", "appliedAt", "createdAt", "updatedAt",
        ].sort());
        expect(item.company).toMatch(/^Export /);
        expect(item.notes).toBe("Private application notes");
        expect(item.appliedAt).toBe("2026-12-01T00:00:00.000Z");
      }
    } finally {
      await prisma.user.delete({ where: { id: foreign.id } });
    }
  });

  it("rejects export filters and user-selection parameters", async () => {
    await agent.get("/api/applications/export?userId=someone-else").expect(400);
    await agent.get("/api/applications/export?status=interview").expect(400);
  });

  it("fails the complete export when its record limit is exceeded", async () => {
    const owner = await prisma.user.findUniqueOrThrow({ where: { email: TEST_EMAIL } });
    await prisma.jobApplication.createMany({ data: Array.from({ length: 1001 }, () => ({
      userId: owner.id, company: "Export limit", position: "Engineer",
    })) });
    const response = await agent.get("/api/applications/export").expect(413);
    expect(response.body.code).toBe("EXPORT_TOO_LARGE");
    expect(response.body).not.toHaveProperty("applications");
    const one = await prisma.jobApplication.findFirstOrThrow({ where: { userId: owner.id } });
    await prisma.jobApplication.delete({ where: { id: one.id } });
    const boundary = await agent.get("/api/applications/export").expect(200);
    expect(boundary.body.applications).toHaveLength(1000);
  });

  it("fails the complete export when its byte limit is exceeded", async () => {
    const owner = await prisma.user.findUniqueOrThrow({ where: { email: TEST_EMAIL } });
    await prisma.jobApplication.createMany({ data: Array.from({ length: 6 }, () => ({
      userId: owner.id, company: "Large export", position: "Engineer", notes: "界".repeat(350000),
    })) });
    const response = await agent.get("/api/applications/export").expect(413);
    expect(response.body.code).toBe("EXPORT_TOO_LARGE");
    expect(response.body).not.toHaveProperty("applications");
  });

  it("rate limits repeated export requests", async () => {
    for (let index = 0; index < 5; index += 1) {
      await agent.get("/api/applications/export").expect(200);
    }
    await agent.get("/api/applications/export").expect(429);
  });

  it("returns an empty application list", async () => {
    const response = await agent.get("/api/applications");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: [],
      pagination: {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
      },
    });
  });

  it("creates an application", async () => {
    const response = await agent.post("/api/applications").send({
      company: "IBM",
      position: "Consulting Associate",
      status: "applied",
    });

    expect(response.status).toBe(201);

    expect(response.body).toEqual(
      expect.objectContaining({
        id: expect.any(String),
        company: "IBM",
        position: "Consulting Associate",
        status: "applied",
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      }),
    );
  });

  it.each([
    { company: "x".repeat(201) },
    { jobUrl: "ftp://example.com/job" },
  ])("rejects invalid input before creating or updating records %#", async (invalidInput) => {
    await agent.post("/api/applications").send({
      company: "Boundary Test", position: "Engineer", ...invalidInput,
    }).expect(400);
    const emptyList = await agent.get("/api/applications").expect(200);
    expect(emptyList.body.pagination.total).toBe(0);

    const created = await agent.post("/api/applications").send({
      company: "Boundary Test", position: "Engineer",
    }).expect(201);
    await agent.patch(`/api/applications/${created.body.id}`).send(invalidInput).expect(400);
    const unchanged = await agent.get(`/api/applications/${created.body.id}`).expect(200);
    expect(unchanged.body.company).toBe("Boundary Test");
    expect(unchanged.body).not.toHaveProperty("jobUrl");
  });

  it("rejects an empty company", async () => {
    const response = await agent.post("/api/applications").send({
      company: "",
      position: "Software Developer",
    });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: "Company is required",
    });
  });

  it("rejects an invalid status", async () => {
    const response = await agent.post("/api/applications").send({
      company: "Example Company",
      position: "QA Tester",
      status: "pending",
    });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: "Invalid application status",
    });
  });

  it("retrieves an application by ID", async () => {
    const createResponse = await agent.post("/api/applications").send({
      company: "Accenture",
      position: "Associate Software Engineer",
    });

    const applicationId = createResponse.body.id as string;

    const response = await agent.get(`/api/applications/${applicationId}`);

    expect(response.status).toBe(200);

    expect(response.body).toEqual(
      expect.objectContaining({
        id: applicationId,
        company: "Accenture",
        position: "Associate Software Engineer",
        status: "saved",
      }),
    );
  });

  it("updates an existing application", async () => {
    const createResponse = await agent.post("/api/applications").send({
      company: "PathBuilder",
      position: "QA Analyst",
      status: "applied",
    });

    const applicationId = createResponse.body.id as string;
    const originalCreatedAt = createResponse.body.createdAt as string;

    const response = await agent
      .patch(`/api/applications/${applicationId}`)
      .send({
        status: "interview",
        notes: "Technical interview scheduled.",
      });

    expect(response.status).toBe(200);

    expect(response.body).toEqual(
      expect.objectContaining({
        id: applicationId,
        company: "PathBuilder",
        position: "QA Analyst",
        status: "interview",
        notes: "Technical interview scheduled.",
        createdAt: originalCreatedAt,
        updatedAt: expect.any(String),
      }),
    );
  });

  it("clears optional application fields", async () => {
    const createResponse = await agent.post("/api/applications").send({
      company: "Clearable",
      position: "Optional Fields",
      location: "Remote",
      jobUrl: "https://example.com/job",
      notes: "Initial note",
      appliedAt: "2026-08-20T00:00:00.000Z",
    });

    const applicationId = createResponse.body.id as string;

    const response = await agent
      .patch(`/api/applications/${applicationId}`)
      .send({
        location: null,
        jobUrl: null,
        notes: null,
        appliedAt: null,
      });

    expect(response.status).toBe(200);
    expect(response.body).not.toHaveProperty("location");
    expect(response.body).not.toHaveProperty("jobUrl");
    expect(response.body).not.toHaveProperty("notes");
    expect(response.body).not.toHaveProperty("appliedAt");
  });

  it("deletes an existing application", async () => {
    const createResponse = await agent.post("/api/applications").send({
      company: "IBM",
      position: "Technical Support Specialist",
    });

    const applicationId = createResponse.body.id as string;

    const deleteResponse = await agent.delete(
      `/api/applications/${applicationId}`,
    );

    expect(deleteResponse.status).toBe(204);
    expect(deleteResponse.text).toBe("");

    const getResponse = await agent.get(`/api/applications/${applicationId}`);

    expect(getResponse.status).toBe(404);
    expect(getResponse.body).toEqual({
      error: "Application not found",
    });
  });

  it("rejects a missing position", async () => {
    const response = await agent.post("/api/applications").send({
      company: "IBM",
    });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: "Position is required",
    });
  });

  it("returns 404 when retrieving an unknown application", async () => {
    const response = await agent.get(
      `/api/applications/${nonexistentApplicationId}`,
    );

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: "Application not found",
    });
  });

  it("returns 404 when deleting an unknown application", async () => {
    const response = await agent.delete(
      `/api/applications/${nonexistentApplicationId}`,
    );

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: "Application not found",
    });
  });

  it("rejects an empty company update", async () => {
    const createResponse = await agent.post("/api/applications").send({
      company: "IBM",
      position: "Software Developer",
    });

    const applicationId = createResponse.body.id as string;

    const response = await agent
      .patch(`/api/applications/${applicationId}`)
      .send({
        company: "",
      });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: "Company cannot be empty",
    });
  });

  it("rejects an invalid status update", async () => {
    const createResponse = await agent.post("/api/applications").send({
      company: "IBM",
      position: "Software Developer",
    });

    const applicationId = createResponse.body.id as string;

    const response = await agent
      .patch(`/api/applications/${applicationId}`)
      .send({
        status: "pending",
      });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: "Invalid application status",
    });
  });

  it("returns 404 when updating an unknown application", async () => {
    const response = await agent
      .patch(`/api/applications/${nonexistentApplicationId}`)
      .send({
        status: "interview",
      });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: "Application not found",
    });
  });

  it("rejects an empty update", async () => {
    const createResponse = await agent.post("/api/applications").send({
      company: "IBM",
      position: "Software Developer",
    });

    const applicationId = createResponse.body.id as string;

    const response = await agent
      .patch(`/api/applications/${applicationId}`)
      .send({});

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: "At least one field is required",
    });
  });

  it("rejects unknown creation fields", async () => {
    const response = await agent.post("/api/applications").send({
      company: "IBM",
      position: "Software Developer",
      unexpectedField: "not allowed",
    });

    expect(response.status).toBe(400);
  });

  it("rejects a malformed application ID", async () => {
    const response = await agent.get("/api/applications/not-a-valid-uuid");

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: "Application ID must be a valid UUID",
    });
  });

  it("searches applications by company or position", async () => {
    await agent.post("/api/applications").send({
      company: "IBM Philippines",
      position: "Technical Support Specialist",
    });

    await agent.post("/api/applications").send({
      company: "Acme Corporation",
      position: "Data Analyst",
    });

    const response = await agent.get("/api/applications?search=ibm");

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toEqual(
      expect.objectContaining({
        company: "IBM Philippines",
      }),
    );
  });

  it("filters applications by status", async () => {
    await agent.post("/api/applications").send({
      company: "IBM",
      position: "Developer",
      status: "interview",
    });

    await agent.post("/api/applications").send({
      company: "Accenture",
      position: "Associate Engineer",
      status: "applied",
    });

    const response = await agent.get("/api/applications?status=interview");

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].status).toBe("interview");
  });

  it("filters applications by repeated statuses", async () => {
    await agent.post("/api/applications").send({
      company: "Rejected Company",
      position: "Rejected Role",
      status: "rejected",
    });

    await agent.post("/api/applications").send({
      company: "Withdrawn Company",
      position: "Withdrawn Role",
      status: "withdrawn",
    });

    await agent.post("/api/applications").send({
      company: "Active Company",
      position: "Active Role",
      status: "applied",
    });

    const response = await agent.get(
      "/api/applications?status=rejected&status=withdrawn",
    );

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(2);
    expect(response.body.data.map((application: { status: string }) => application.status)).toEqual(
      expect.arrayContaining(["rejected", "withdrawn"]),
    );
    expect(response.body.pagination).toMatchObject({
      total: 2,
    });
  });

  it("rejects unauthenticated application stats requests", async () => {
    const response = await request(app).get("/api/applications/stats");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: "Authentication required",
    });
  });

  it("returns current-user application statistics by status", async () => {
    await agent.post("/api/applications").send({
      company: "Saved Company",
      position: "Saved Role",
      status: "saved",
    });

    await agent.post("/api/applications").send({
      company: "Applied Company",
      position: "Applied Role",
      status: "applied",
    });

    await agent.post("/api/applications").send({
      company: "Interview Company",
      position: "Interview Role",
      status: "interview",
    });

    await agent.post("/api/applications").send({
      company: "Offer Company",
      position: "Offer Role",
      status: "offer",
    });

    await agent.post("/api/applications").send({
      company: "Rejected Company",
      position: "Rejected Role",
      status: "rejected",
    });

    await agent.post("/api/applications").send({
      company: "Withdrawn Company",
      position: "Withdrawn Role",
      status: "withdrawn",
    });

    const response = await agent.get("/api/applications/stats");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      total: 6,
      active: 4,
      interviews: 1,
      offers: 1,
      countsByStatus: {
        saved: 1,
        applied: 1,
        screening: 0,
        interview: 1,
        assessment: 0,
        offer: 1,
        rejected: 1,
        withdrawn: 1,
      },
    });
  });

  it("isolates application statistics between users", async () => {
    const secondAgent = request.agent(app);
    attachCsrfToUnsafeRequests(secondAgent, await getCsrfToken(secondAgent));

    await secondAgent
      .post("/api/auth/register")
      .send({
        name: "Second Tester",
        email: STATS_USER_EMAIL,
        password: TEST_PASSWORD,
      })
      .expect(201);
    attachCsrfToUnsafeRequests(secondAgent, await getCsrfToken(secondAgent));

    await agent.post("/api/applications").send({
      company: "First User Company",
      position: "First User Role",
      status: "interview",
    });

    await secondAgent.post("/api/applications").send({
      company: "Second User Company",
      position: "Second User Role",
      status: "rejected",
    });

    const firstResponse = await agent.get("/api/applications/stats");
    const secondResponse = await secondAgent.get("/api/applications/stats");

    expect(firstResponse.status).toBe(200);
    expect(firstResponse.body).toMatchObject({
      total: 1,
      active: 1,
      interviews: 1,
      offers: 0,
    });

    expect(secondResponse.status).toBe(200);
    expect(secondResponse.body).toMatchObject({
      total: 1,
      active: 0,
      interviews: 0,
      offers: 0,
    });
  });

  it("sorts applications by updated date", async () => {
    const olderResponse = await agent.post("/api/applications").send({
      company: "Older Company",
      position: "Older Role",
    });

    await agent.post("/api/applications").send({
      company: "Newer Company",
      position: "Newer Role",
    });

    const olderId = olderResponse.body.id as string;

    await agent.patch(`/api/applications/${olderId}`).send({
      notes: "Recently updated.",
    });

    const response = await agent.get(
      "/api/applications?sortBy=updatedAt&sortOrder=desc",
    );

    expect(response.status).toBe(200);
    expect(response.body.data[0]).toMatchObject({
      id: olderId,
      company: "Older Company",
    });
  });

  it("rejects unsupported application sort fields", async () => {
    const response = await agent.get("/api/applications?sortBy=updated");

    expect(response.status).toBe(400);
  });

  it("paginates application results", async () => {
    await agent.post("/api/applications").send({
      company: "Company One",
      position: "Developer",
    });

    await agent.post("/api/applications").send({
      company: "Company Two",
      position: "QA Tester",
    });

    await agent.post("/api/applications").send({
      company: "Company Three",
      position: "Technical Support",
    });

    const response = await agent.get("/api/applications?page=2&limit=2");

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);

    expect(response.body.pagination).toEqual({
      page: 2,
      limit: 2,
      total: 3,
      totalPages: 2,
    });
  });

  it("rejects an excessive page limit", async () => {
    const response = await agent.get("/api/applications?limit=101");

    expect(response.status).toBe(400);
  });

  it("prevents users from accessing another user's application", async () => {
    const secondAgent = request.agent(app);
    attachCsrfToUnsafeRequests(secondAgent, await getCsrfToken(secondAgent));

    await secondAgent
      .post("/api/auth/register")
      .send({
        name: "Second Tester",
        email: SECOND_USER_EMAIL,
        password: TEST_PASSWORD,
      })
      .expect(201);
    attachCsrfToUnsafeRequests(secondAgent, await getCsrfToken(secondAgent));

    const createResponse = await secondAgent.post("/api/applications").send({
      company: "Private Company",
      position: "Private Position",
    });

    expect(createResponse.status).toBe(201);

    const applicationId = createResponse.body.id as string;

    const firstUserList = await agent.get("/api/applications");

    expect(firstUserList.status).toBe(200);
    expect(firstUserList.body.data).toEqual([]);

    await agent.get(`/api/applications/${applicationId}`).expect(404);

    await agent
      .patch(`/api/applications/${applicationId}`)
      .send({
        status: "interview",
      })
      .expect(404);

    await agent.delete(`/api/applications/${applicationId}`).expect(404);

    const ownerResponse = await secondAgent.get(
      `/api/applications/${applicationId}`,
    );

    expect(ownerResponse.status).toBe(200);

    expect(ownerResponse.body).toMatchObject({
      id: applicationId,
      company: "Private Company",
      position: "Private Position",
    });
  });
});
