import { describe, expect, it } from "vitest";
import {
  createApplicationSchema,
  updateApplicationSchema,
} from "../src/modules/applications/application.schema.js";

const validApplication = { company: "Example", position: "Engineer" };

describe("application input boundaries", () => {
  it("preserves pasted description whitespace and accepts independent date-only deadlines", () => {
    const jobDescription = "  Role details\n\n<script>literal text</script>  ";
    expect(createApplicationSchema.parse({ ...validApplication, jobDescription, jobDescriptionSourceUrl: "https://example.com/original", applicationDeadline: "2028-02-29" }))
      .toMatchObject({ jobDescription, applicationDeadline: "2028-02-29" });
    expect(updateApplicationSchema.parse({ jobDescription: null, applicationDeadline: null }))
      .toEqual({ jobDescription: null, applicationDeadline: null });
  });
  it("bounds description and source, rejects orphan sources and forged capture dates", () => {
    expect(createApplicationSchema.safeParse({ ...validApplication, jobDescription: "x".repeat(20000) }).success).toBe(true);
    for (const fields of [
      { jobDescription: " " }, { jobDescription: "x".repeat(20001) }, { jobDescription: "text\u0000tail" },
      { jobDescription: "text", jobDescriptionSourceUrl: "javascript:alert(1)" },
      { jobDescription: "text", jobDescriptionSourceUrl: "https://example.com/\u0000" },
      { jobDescription: "text", jobDescriptionSourceUrl: `https://example.com/${"x".repeat(2000)}` },
      { jobDescriptionSourceUrl: "https://example.com/job" },
      { jobDescription: "text", jobDescriptionCapturedAt: "2026-12-01T00:00:00Z" },
      { applicationDeadline: "2026-02-29" }, { applicationDeadline: "2026-12-05T00:00:00Z" },
    ]) {
      expect(createApplicationSchema.safeParse({ ...validApplication, ...fields }).success).toBe(false);
      expect(updateApplicationSchema.safeParse(fields).success).toBe(false);
    }
  });
  it("measures snapshot text and source boundaries in Unicode code points", () => {
    const prefix = "https://example.com/";
    const source = prefix + "😀".repeat(2000 - prefix.length);
    expect(createApplicationSchema.safeParse({ ...validApplication, jobDescription: "😀".repeat(20000), jobDescriptionSourceUrl: source }).success).toBe(true);
    expect(updateApplicationSchema.safeParse({ jobDescription: "😀".repeat(20001) }).success).toBe(false);
    expect(updateApplicationSchema.safeParse({ jobDescription: "Text", jobDescriptionSourceUrl: `${source}😀` }).success).toBe(false);
  });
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
