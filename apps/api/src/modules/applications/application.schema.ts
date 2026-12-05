import { z } from "zod";

import { APPLICATION_STATUSES } from "./application.types.js";

const statusQuerySchema = z.enum(APPLICATION_STATUSES, {
  error: "Invalid application status",
});

const calendarDateSchema = z.iso.date("Enter a valid date as YYYY-MM-DD")
  .refine((value) => !value.startsWith("0000-"), "Year must be between 0001 and 9999");
const nextActionSchema = z.string().trim().min(1, "Next action cannot be empty").max(200, "Next action must contain at most 200 characters");

export const applicationExportQuerySchema = z.object({}).strict();

const jobUrlSchema = z
  .string()
  .url("Job URL must be valid")
  .regex(/^https?:\/\//i, "Job URL must use HTTP or HTTPS");

const descriptionSchema = z.string().min(1).max(20000, "Job description must contain at most 20,000 characters")
  .refine((value) => value.trim().length > 0, "Job description cannot be blank")
  .refine((value) => !value.includes("\u0000"), "Job description cannot contain null characters");
const descriptionSourceSchema = jobUrlSchema.max(2000, "Source URL must contain at most 2,000 characters")
  .refine((value) => !value.includes("\u0000"), "Source URL cannot contain null characters");

function validateSnapshot(input: { jobDescription?: string | null | undefined; jobDescriptionSourceUrl?: string | null | undefined }, context: z.RefinementCtx) {
  if (input.jobDescriptionSourceUrl !== undefined && typeof input.jobDescription !== "string" &&
    !(input.jobDescription === null && input.jobDescriptionSourceUrl === null)) {
    context.addIssue({ code: "custom", path: ["jobDescriptionSourceUrl"], message: "Include the job description when saving its source URL" });
  }
}

export const applicationIdSchema = z
  .string({
    error: "Application ID must be a valid UUID",
  })
  .uuid("Application ID must be a valid UUID");

const applicationFieldsSchema = z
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
    nextAction: nextActionSchema.optional(),
    followUpDate: calendarDateSchema.optional(),
    jobDescription: descriptionSchema.optional(),
    jobDescriptionSourceUrl: descriptionSourceSchema.optional(),
    applicationDeadline: calendarDateSchema.optional(),
    appliedAt: z.string().datetime("Applied date must be valid").optional(),
  })
  .strict();

export const createApplicationSchema = applicationFieldsSchema.superRefine(validateSnapshot);

export const updateApplicationSchema = applicationFieldsSchema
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
    nextAction: nextActionSchema.nullable().optional(),
    followUpDate: calendarDateSchema.nullable().optional(),
    jobDescription: descriptionSchema.nullable().optional(),
    jobDescriptionSourceUrl: descriptionSourceSchema.nullable().optional(),
    applicationDeadline: calendarDateSchema.nullable().optional(),
    appliedAt: z
      .string()
      .datetime("Applied date must be valid")
      .nullable()
      .optional(),
  })
  .superRefine(validateSnapshot)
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
      .enum(["createdAt", "updatedAt", "appliedAt", "company", "followUpDate"])
      .default("createdAt"),

    sortOrder: z.enum(["asc", "desc"]).default("desc"),

    page: z.coerce.number().int().min(1).default(1),

    limit: z.coerce.number().int().min(1).max(100).default(20),
    followUp: z.literal("due").optional(),
    today: calendarDateSchema.optional(),
  })
  .strict()
  .refine((input) => (input.followUp === undefined) === (input.today === undefined), {
    message: "Due follow-ups require both followUp=due and today's calendar date",
  });

export type ListApplicationsQuery = z.infer<typeof listApplicationsQuerySchema>;
