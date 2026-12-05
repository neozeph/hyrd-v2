import { describe, expect, it } from "vitest";
import {
  createApplicationSchema,
  updateApplicationSchema,
} from "../src/modules/applications/application.schema.js";

const validApplication = { company: "Example", position: "Engineer" };

describe("application input boundaries", () => {
  it("accepts independent next actions and real date-only follow-ups", () => {
    expect(createApplicationSchema.parse({ ...validApplication, nextAction: "  Email recruiter  ", followUpDate: "2028-02-29" }))
      .toMatchObject({ nextAction: "Email recruiter", followUpDate: "2028-02-29" });
    expect(updateApplicationSchema.parse({ nextAction: null, followUpDate: null }))
      .toEqual({ nextAction: null, followUpDate: null });
    expect(updateApplicationSchema.parse({ followUpDate: "2026-12-05" })).toEqual({ followUpDate: "2026-12-05" });
  });
  it.each(["2026-02-29", "2026-04-31", "2026-13-01", "2026-1-01", "0000-01-01", "2026-12-05T00:00:00Z"])("rejects invalid follow-up dates: %s", (followUpDate) => {
    expect(createApplicationSchema.safeParse({ ...validApplication, followUpDate }).success).toBe(false);
    expect(updateApplicationSchema.safeParse({ followUpDate }).success).toBe(false);
  });
  it("bounds next actions without requiring a date", () => {
    expect(updateApplicationSchema.safeParse({ nextAction: "x".repeat(200) }).success).toBe(true);
    for (const nextAction of [" ", "x".repeat(201)]) {
      expect(createApplicationSchema.safeParse({ ...validApplication, nextAction }).success).toBe(false);
      expect(updateApplicationSchema.safeParse({ nextAction }).success).toBe(false);
    }
  });
  it.each(["company", "position", "location"])(
    "accepts 200 characters but rejects 201 for %s on create and update",
    (field) => {
      expect(createApplicationSchema.safeParse({
        ...validApplication, [field]: "x".repeat(200),
      }).success).toBe(true);
      expect(updateApplicationSchema.safeParse({ [field]: "x".repeat(200) }).success).toBe(true);
      expect(createApplicationSchema.safeParse({
        ...validApplication, [field]: "x".repeat(201),
      }).success).toBe(false);
      expect(updateApplicationSchema.safeParse({ [field]: "x".repeat(201) }).success).toBe(false);
    },
  );

  it.each(["ftp://example.com/job", "javascript:alert(1)", "data:text/plain,job"])(
    "rejects non-web job links on create and update: %s",
    (jobUrl) => {
      expect(createApplicationSchema.safeParse({ ...validApplication, jobUrl }).success).toBe(false);
      expect(updateApplicationSchema.safeParse({ jobUrl }).success).toBe(false);
    },
  );

  it.each(["https://example.com/job", "http://example.com/job", "HTTPS://example.com/job"])(
    "preserves supported web job links: %s",
    (jobUrl) => {
      expect(createApplicationSchema.safeParse({ ...validApplication, jobUrl }).success).toBe(true);
      expect(updateApplicationSchema.safeParse({ jobUrl }).success).toBe(true);
    },
  );

  it("preserves clearing optional fields", () => {
    expect(updateApplicationSchema.parse({ location: null, jobUrl: null })).toEqual({
      location: null, jobUrl: null,
    });
  });
});
