export const openApiDocument = {
  openapi: "3.0.3",

  info: {
    title: "Hyrd API",
    version: "0.1.0",
    description: "REST API for the Hyrd personal job-application tracker.",
  },

  servers: [
    {
      url: "http://localhost:3000",
      description: "Local development",
    },
  ],

  tags: [
    {
      name: "System",
      description: "API health and system endpoints",
    },
    {
      name: "Applications",
      description: "Job-application management",
    },
  ],

  paths: {
    "/api/auth/account": {
      delete: {
        tags: ["Authentication"],
        summary: "Permanently delete the current account and its applications and sessions",
        description: "Requires a session-bound X-CSRF-Token and current password. Five attempts per IP per 15 minutes. The session determines the account. Active database records are removed, not backups or downloaded exports.",
        security: [{ sessionCookie: [] }],
        parameters: [{ name: "X-CSRF-Token", in: "header", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: {
            type: "object", additionalProperties: false, required: ["password", "confirmation"],
            properties: {
              password: { type: "string", minLength: 1, maxLength: 128, writeOnly: true },
              confirmation: { type: "string", enum: ["DELETE"] },
            },
          } } },
        },
        responses: {
          "204": { description: "Account deleted and session/CSRF cookies cleared" },
          "400": { description: "Invalid password or confirmation input" },
          "401": { description: "Authentication required or session expired" },
          "403": { description: "Wrong password, changed credentials, invalid CSRF, or forbidden Origin" },
          "429": { description: "Too many deletion attempts" },
        },
      },
    },
    "/api/health": {
      get: {
        tags: ["System"],
        summary: "Check API health",

        responses: {
          "200": {
            description: "The API is running",

            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["status", "service"],

                  properties: {
                    status: {
                      type: "string",
                      example: "ok",
                    },

                    service: {
                      type: "string",
                      example: "hyrd-api",
                    },
                  },
                },
              },
            },
          },
        },
      },
    },

    "/api/applications": {
      get: {
        tags: ["Applications"],
        summary: "List job applications",

        parameters: [
          { name: "followUp", in: "query", description: "Use due together with today to include dated follow-ups on or before the supplied calendar day, across all statuses.", schema: { type: "string", enum: ["due"] } },
          { name: "today", in: "query", description: "Device-local YYYY-MM-DD, years 0001–9999. Required with followUp=due, rejected without it.", schema: { type: "string", format: "date" } },
          {
            name: "status",
            in: "query",
            schema: {
              oneOf: [
                {
                  $ref: "#/components/schemas/ApplicationStatus",
                },
                {
                  type: "array",
                  items: {
                    $ref: "#/components/schemas/ApplicationStatus",
                  },
                },
              ],
            },
            style: "form",
            explode: true,
          },
          {
            name: "search",
            in: "query",
            schema: {
              type: "string",
              maxLength: 100,
            },
          },
          {
            name: "sortBy",
            in: "query",
            schema: {
              type: "string",
              enum: ["createdAt", "updatedAt", "appliedAt", "company", "followUpDate"],
              default: "createdAt",
            },
          },
          {
            name: "sortOrder",
            in: "query",
            schema: {
              type: "string",
              enum: ["asc", "desc"],
              default: "desc",
            },
          },
          {
            name: "page",
            in: "query",
            schema: {
              type: "integer",
              minimum: 1,
              default: 1,
            },
          },
          {
            name: "limit",
            in: "query",
            schema: {
              type: "integer",
              minimum: 1,
              maximum: 100,
              default: 20,
            },
          },
        ],

        responses: {
          "200": {
            description: "Paginated application list",

            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApplicationList",
                },
              },
            },
          },

          "400": {
            description: "Invalid query parameters",

            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Error",
                },
              },
            },
          },
        },
      },

      post: {
        tags: ["Applications"],
        summary: "Create a job application",

        requestBody: {
          required: true,

          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/CreateApplicationInput",
              },
            },
          },
        },

        responses: {
          "201": {
            description: "Application created",

            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/JobApplication",
                },
              },
            },
          },

          "400": {
            description: "Invalid application data",

            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Error",
                },
              },
            },
          },
        },
      },
    },

    "/api/applications/export": {
      get: {
        tags: ["Applications"],
        summary: "Download the signed-in user's applications as JSON",
        description: "All owned applications, independent of list filters. No query parameters. Maximum 1,000 applications and 5 MiB of UTF-8 JSON, with five requests per IP per 15 minutes. Over-limit exports fail entirely. Excludes account and authentication data.",
        security: [{ sessionCookie: [] }],
        responses: {
          "200": {
            description: "A consistent, versioned application snapshot",
            headers: {
              "Cache-Control": { schema: { type: "string", example: "private, no-store" } },
              "Content-Disposition": { schema: { type: "string", example: 'attachment; filename="hyrd-applications-2026-12-05.json"' } },
            },
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApplicationExport" } } },
          },
          "400": { description: "Unexpected query parameters" },
          "401": { description: "Authentication required" },
          "413": { description: "Export exceeds record or byte limit; no partial file" },
          "429": { description: "Export rate limit exceeded" },
          "500": { description: "Export could not be completed; no partial file" },
        },
      },
    },

    "/api/applications/stats": {
      get: {
        tags: ["Applications"],
        summary: "Get application statistics",

        responses: {
          "200": {
            description: "Current user's application statistics",

            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApplicationStats",
                },
              },
            },
          },
        },
      },
    },

    "/api/applications/{id}": {
      parameters: [
        {
          name: "id",
          in: "path",
          required: true,
          description: "Application UUID",

          schema: {
            type: "string",
            format: "uuid",
          },
        },
      ],

      get: {
        tags: ["Applications"],
        summary: "Retrieve one application",

        responses: {
          "200": {
            description: "Application found",

            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/JobApplication",
                },
              },
            },
          },

          "400": {
            description: "Invalid application UUID",

            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Error",
                },
              },
            },
          },

          "404": {
            description: "Application not found",

            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Error",
                },
              },
            },
          },
        },
      },

      patch: {
        tags: ["Applications"],
        summary: "Update an application",

        requestBody: {
          required: true,

          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/UpdateApplicationInput",
              },
            },
          },
        },

        responses: {
          "200": {
            description: "Application updated",

            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/JobApplication",
                },
              },
            },
          },

          "400": {
            description: "Invalid ID or update data",

            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Error",
                },
              },
            },
          },

          "404": {
            description: "Application not found",

            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Error",
                },
              },
            },
          },
        },
      },

      delete: {
        tags: ["Applications"],
        summary: "Delete an application",

        responses: {
          "204": {
            description: "Application deleted",
          },

          "400": {
            description: "Invalid application UUID",

            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Error",
                },
              },
            },
          },

          "404": {
            description: "Application not found",

            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Error",
                },
              },
            },
          },
        },
      },
    },
  },

  components: {
    securitySchemes: {
      sessionCookie: { type: "apiKey", in: "cookie", name: "hyrd_session" },
    },
    schemas: {
      ApplicationExport: {
        type: "object",
        required: ["schemaVersion", "exportedAt", "applications"],
        additionalProperties: false,
        properties: {
          schemaVersion: { type: "integer", enum: [1] },
          exportedAt: { type: "string", format: "date-time" },
          applications: { type: "array", maxItems: 1000, items: { $ref: "#/components/schemas/JobApplication" } },
        },
      },
      ApplicationStatus: {
        type: "string",
        enum: [
          "saved",
          "applied",
          "screening",
          "interview",
          "assessment",
          "offer",
          "rejected",
          "withdrawn",
        ],
      },

      JobApplication: {
        type: "object",

        required: [
          "id",
          "company",
          "position",
          "status",
          "createdAt",
          "updatedAt",
        ],

        properties: {
          id: {
            type: "string",
            format: "uuid",
          },

          company: {
            type: "string",
            example: "IBM",
          },

          position: {
            type: "string",
            example: "Software Developer",
          },

          status: {
            $ref: "#/components/schemas/ApplicationStatus",
          },

          location: {
            type: "string",
            example: "Quezon City",
          },

          jobUrl: {
            type: "string",
            format: "uri",
          },

          notes: {
            type: "string",
          },
          jobDescription: { type: "string", minLength: 1, maxLength: 20000, description: "Plain text preserved as saved. Included in detail/export responses, omitted from lists." },
          jobDescriptionSourceUrl: { type: "string", format: "uri", maxLength: 2000, description: "User-supplied HTTP/HTTPS reference, not fetched or verified." },
          jobDescriptionCapturedAt: { type: "string", format: "date-time", readOnly: true, description: "Server-recorded time the current snapshot was saved." },
          applicationDeadline: { type: "string", format: "date", description: "YYYY-MM-DD, years 0001–9999. No closing time or timezone is implied." },
          nextAction: { type: "string", minLength: 1, maxLength: 200 },
          followUpDate: { type: "string", format: "date", description: "Calendar date YYYY-MM-DD, years 0001–9999. No timezone conversion." },

          appliedAt: {
            type: "string",
            format: "date-time",
          },

          createdAt: {
            type: "string",
            format: "date-time",
          },

          updatedAt: {
            type: "string",
            format: "date-time",
          },
        },
      },

      CreateApplicationInput: {
        type: "object",
        additionalProperties: false,
        required: ["company", "position"],

        properties: {
          company: {
            type: "string",
            minLength: 1,
            example: "IBM",
          },

          position: {
            type: "string",
            minLength: 1,
            example: "Software Developer",
          },

          status: {
            $ref: "#/components/schemas/ApplicationStatus",
          },

          location: {
            type: "string",
            example: "Quezon City",
          },

          jobUrl: {
            type: "string",
            format: "uri",
          },

          notes: {
            type: "string",
          },
          jobDescription: { type: "string", minLength: 1, maxLength: 20000, description: "Nonblank plain text, no null characters. Whitespace is preserved." },
          jobDescriptionSourceUrl: { type: "string", format: "uri", maxLength: 2000, description: "HTTP/HTTPS only. Requires jobDescription in the same request. Not fetched." },
          applicationDeadline: { type: "string", format: "date", description: "YYYY-MM-DD, years 0001–9999." },
          nextAction: { type: "string", minLength: 1, maxLength: 200 },
          followUpDate: { type: "string", format: "date", description: "Calendar date YYYY-MM-DD, years 0001–9999. No timezone conversion." },

          appliedAt: {
            type: "string",
            format: "date-time",
          },
        },
      },

      UpdateApplicationInput: {
        type: "object",
        additionalProperties: false,
        minProperties: 1,

        properties: {
          company: {
            type: "string",
            minLength: 1,
          },

          position: {
            type: "string",
            minLength: 1,
          },

          status: {
            $ref: "#/components/schemas/ApplicationStatus",
          },

          location: {
            nullable: true,
            oneOf: [{ type: "string", minLength: 1 }, { type: "null" }],
          },

          jobUrl: {
            nullable: true,
            oneOf: [{ type: "string", format: "uri" }, { type: "null" }],
          },

          jobDescription: { type: "string", nullable: true, minLength: 1, maxLength: 20000, description: "Replace the current snapshot, updating server capture time. Null clears text, source and capture time. Omit to preserve." },
          jobDescriptionSourceUrl: { type: "string", nullable: true, format: "uri", maxLength: 2000, description: "HTTP/HTTPS only. Include jobDescription when changing source. Omission during replacement clears the previous source." },
          applicationDeadline: { type: "string", nullable: true, format: "date", description: "YYYY-MM-DD, years 0001–9999. Null clears, omission preserves." },
          nextAction: { type: "string", nullable: true, minLength: 1, maxLength: 200 },
          followUpDate: { type: "string", format: "date", nullable: true, description: "Send null to clear. Omit to preserve." },
          notes: {
            nullable: true,
            oneOf: [{ type: "string" }, { type: "null" }],
          },

          appliedAt: {
            nullable: true,
            oneOf: [{ type: "string", format: "date-time" }, { type: "null" }],
          },
        },
      },

      ApplicationList: {
        type: "object",
        required: ["data", "pagination"],

        properties: {
          data: {
            type: "array",
            items: {
              $ref: "#/components/schemas/JobApplication",
            },
          },

          pagination: {
            type: "object",
            required: ["page", "limit", "total", "totalPages"],

            properties: {
              page: {
                type: "integer",
                example: 1,
              },

              limit: {
                type: "integer",
                example: 20,
              },

              total: {
                type: "integer",
                example: 37,
              },

              totalPages: {
                type: "integer",
                example: 2,
              },
            },
          },
        },
      },

      ApplicationStats: {
        type: "object",
        required: [
          "total",
          "active",
          "interviews",
          "offers",
          "countsByStatus",
        ],

        properties: {
          total: {
            type: "integer",
            example: 12,
          },

          active: {
            type: "integer",
            example: 8,
          },

          interviews: {
            type: "integer",
            example: 2,
          },

          offers: {
            type: "integer",
            example: 1,
          },

          countsByStatus: {
            type: "object",
            required: [
              "saved",
              "applied",
              "screening",
              "interview",
              "assessment",
              "offer",
              "rejected",
              "withdrawn",
            ],

            properties: {
              saved: { type: "integer", example: 1 },
              applied: { type: "integer", example: 3 },
              screening: { type: "integer", example: 1 },
              interview: { type: "integer", example: 2 },
              assessment: { type: "integer", example: 1 },
              offer: { type: "integer", example: 1 },
              rejected: { type: "integer", example: 2 },
              withdrawn: { type: "integer", example: 1 },
            },
          },
        },
      },

      Error: {
        type: "object",
        required: ["error"],

        properties: {
          error: {
            type: "string",
            example: "Application not found",
          },
        },
      },
    },
  },
} as const;
