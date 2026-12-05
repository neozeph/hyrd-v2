import { Router } from "express";

import { requireAuthentication } from "../auth/auth.middleware.js";
import { createRateLimit } from "../../middleware/rate-limit.js";

import {
  getApplicationsExport,
  getApplication,
  getApplicationStats,
  getApplications,
  patchApplication,
  postApplication,
  removeApplication,
} from "./application.controller.js";

export const applicationRouter = Router();

applicationRouter.use(requireAuthentication);

applicationRouter.get("/stats", getApplicationStats);
applicationRouter.get("/export", createRateLimit({
  keyPrefix: "application-export", limit: 5, windowMs: 15 * 60 * 1000,
}), getApplicationsExport);
applicationRouter.get("/:id", getApplication);
applicationRouter.get("/", getApplications);
applicationRouter.post("/", postApplication);
applicationRouter.patch("/:id", patchApplication);
applicationRouter.delete("/:id", removeApplication);
