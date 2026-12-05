import { describe, expect, it } from "vitest";
import {
  createApplicationSchema,
  updateApplicationSchema,
} from "../src/modules/applications/application.schema.js";

const validApplication = { company: "Example", position: "Engineer" };

describe("application input boundaries", () => {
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
