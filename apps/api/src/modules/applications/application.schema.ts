import { z } from "zod";

import { APPLICATION_STATUSES } from "./application.types.js";

const statusQuerySchema = z.enum(APPLICATION_STATUSES, {
  error: "Invalid application status",
});

export const applicationExportQuerySchema = z.object({}).strict();

const jobUrlSchema = z
  .string()
  .url("Job URL must be valid")
  .regex(/^https?:\/\//i, "Job URL must use HTTP or HTTPS");

export const applicationIdSchema = z
  .string({
    error: "Application ID must be a valid UUID",
  })
  .uuid("Application ID must be a valid UUID");

export const createApplicationSchema = z
  .object({
    company: z
      .string({ error: "Company is required" })
      .trim()
      .min(1, "Company is required")
      .max(200, "Company must contain at most 200 characters"),

    position: z
      .string({ error: "Position is required" })
      .trim()
      .min(1, "Position is required")
      .max(200, "Position must contain at most 200 characters"),

    status: z
      .enum(APPLICATION_STATUSES, {
        error: "Invalid application status",
      })
      .optional(),
    location: z.string().trim().min(1).max(200, "Location must contain at most 200 characters").optional(),
    jobUrl: jobUrlSchema.optional(),
    notes: z.string().trim().optional(),
    appliedAt: z.string().datetime("Applied date must be valid").optional(),
  })
  .strict();

export const updateApplicationSchema = createApplicationSchema
  .partial()
  .extend({
    company: z
      .string({ error: "Company cannot be empty" })
      .trim()
      .min(1, "Company cannot be empty")
      .max(200, "Company must contain at most 200 characters")
      .optional(),

    position: z
      .string({ error: "Position cannot be empty" })
      .trim()
      .min(1, "Position cannot be empty")
      .max(200, "Position must contain at most 200 characters")
      .optional(),

    location: z.string().trim().min(1).max(200, "Location must contain at most 200 characters").nullable().optional(),
    jobUrl: jobUrlSchema.nullable().optional(),
    notes: z.string().trim().nullable().optional(),
    appliedAt: z
      .string()
      .datetime("Applied date must be valid")
      .nullable()
      .optional(),
  })
  .refine((input) => Object.keys(input).length > 0, {
    message: "At least one field is required",
  });

export const listApplicationsQuerySchema = z
  .object({
    status: z
      .union([statusQuerySchema, z.array(statusQuerySchema).min(1)])
      .optional(),

    search: z
      .string()
      .trim()
      .min(1, "Search cannot be empty")
      .max(100, "Search is too long")
      .optional(),

    sortBy: z
      .enum(["createdAt", "updatedAt", "appliedAt", "company"])
      .default("createdAt"),

    sortOrder: z.enum(["asc", "desc"]).default("desc"),

    page: z.coerce.number().int().min(1).default(1),

    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export type ListApplicationsQuery = z.infer<typeof listApplicationsQuerySchema>;
