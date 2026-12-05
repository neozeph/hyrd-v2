import type { Request, Response } from "express";
import {
  applicationExportQuerySchema,
  applicationIdSchema,
  createApplicationSchema,
  updateApplicationSchema,
  listApplicationsQuerySchema,
} from "./application.schema.js";

import {
  exportApplications,
  createApplication,
  deleteApplication,
  getApplicationsStats,
  getApplicationById,
  listApplications,
  updateApplication,
} from "./application.service.js";

export async function getApplicationsExport(request: Request, response: Response): Promise<void> {
  response.set("Cache-Control", "private, no-store");
  applicationExportQuerySchema.parse(request.query);
  const document = await exportApplications(getAuthenticatedUserId(request));
  if (document === undefined) {
    response.status(413).json({
      error: "Export exceeds the limit of 1,000 applications or 5 MiB. No partial file was created.",
      code: "EXPORT_TOO_LARGE",
    });
    return;
  }
  response.attachment(`hyrd-applications-${document.exportedAt.slice(0, 10)}.json`).json(document);
}

function getAuthenticatedUserId(request: Request): string {
  const userId = request.authUser?.id;

  if (userId === undefined) {
    throw new Error("Authenticated user missing from request");
  }

  return userId;
}

export async function getApplications(
  request: Request,
  response: Response,
): Promise<void> {
  const query = listApplicationsQuerySchema.parse(request.query);

  const userId = getAuthenticatedUserId(request);
  const result = await listApplications(userId, query);

  response.status(200).json(result);
}

export async function getApplicationStats(
  request: Request,
  response: Response,
): Promise<void> {
  const userId = getAuthenticatedUserId(request);
  const stats = await getApplicationsStats(userId);

  response.status(200).json(stats);
}

export async function postApplication(
  request: Request,
  response: Response,
): Promise<void> {
  const input = createApplicationSchema.parse(request.body);

  const userId = getAuthenticatedUserId(request);
  const application = await createApplication(userId, input);

  response.status(201).json(application);
}

export async function getApplication(
  request: Request,
  response: Response,
): Promise<void> {
  const id = applicationIdSchema.parse(request.params.id);
  const userId = getAuthenticatedUserId(request);
  const application = await getApplicationById(userId, id);

  if (!application) {
    response.status(404).json({
      error: "Application not found",
    });
    return;
  }

  response.status(200).json(application);
}

export async function patchApplication(
  request: Request,
  response: Response,
): Promise<void> {
  const id = applicationIdSchema.parse(request.params.id);

  const input = updateApplicationSchema.parse(request.body);

  const userId = getAuthenticatedUserId(request);
  const application = await updateApplication(userId, id, input);

  if (!application) {
    response.status(404).json({
      error: "Application not found",
    });
    return;
  }

  response.status(200).json(application);
}

export async function removeApplication(
  request: Request,
  response: Response,
): Promise<void> {
  const id = applicationIdSchema.parse(request.params.id);

  const userId = getAuthenticatedUserId(request);
  const wasDeleted = await deleteApplication(userId, id);

  if (!wasDeleted) {
    response.status(404).json({
      error: "Application not found",
    });
    return;
  }

  response.status(204).send();
}
