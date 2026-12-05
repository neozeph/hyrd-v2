import type {
  ApplicationExport,
  ApplicationListResponse,
  ApplicationStats,
  ApplicationStatus,
  JobApplication,
} from "../types/application";
import { applicationStatuses } from "../types/application";
import { apiRequest } from "./api-client";
import { isCalendarDate } from "./follow-up-dates";

export type ApplicationSortBy = "createdAt" | "updatedAt" | "appliedAt" | "company" | "followUpDate";
export type SortOrder = "asc" | "desc";

export type ApplicationListParams = {
  followUp?: "due";
  today?: string;
  limit?: number;
  page?: number;
  search?: string;
  sortBy?: ApplicationSortBy;
  sortOrder?: SortOrder;
  status?: ApplicationStatus | ApplicationStatus[];
};

export type ApplicationFormInput = {
  jobDescription?: string | null;
  jobDescriptionSourceUrl?: string | null;
  applicationDeadline?: string | null;
  nextAction?: string | null;
  followUpDate?: string | null;
  appliedAt?: string | null;
  company: string;
  jobUrl?: string | null;
  location?: string | null;
  notes?: string | null;
  position: string;
  status?: ApplicationStatus;
};

const statusSet = new Set<string>(applicationStatuses);

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isApplicationStatus(value: unknown): value is ApplicationStatus {
  return isString(value) && statusSet.has(value);
}

function isSnapshotSource(value: unknown): value is string {
  if (!isString(value) || Array.from(value).length > 2000 || value.includes("\u0000")) return false;
  try {
    return ["https:", "http:"].includes(new URL(value).protocol);
  } catch { return false; }
}

function isCaptureTime(value: unknown): value is string {
  return isString(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
}

export function parseApplication(value: unknown): JobApplication {
  if (!isRecord(value)) throw new Error("Invalid application response.");

  const { id, company, position, status, createdAt, updatedAt } = value;

  if ((value.jobDescription !== undefined && (!isString(value.jobDescription) || !value.jobDescription.trim() || value.jobDescription.includes("\u0000") || Array.from(value.jobDescription).length > 20000 || !isCaptureTime(value.jobDescriptionCapturedAt))) ||
    (value.jobDescriptionSourceUrl !== undefined && (!isSnapshotSource(value.jobDescriptionSourceUrl) || !isCaptureTime(value.jobDescriptionCapturedAt))) ||
    (value.jobDescriptionCapturedAt !== undefined && !isCaptureTime(value.jobDescriptionCapturedAt)) ||
    (value.applicationDeadline !== undefined && (!isString(value.applicationDeadline) || !isCalendarDate(value.applicationDeadline)))) {
    throw new Error("Invalid application snapshot response.");
  }

  if ((value.followUpDate !== undefined && (!isString(value.followUpDate) || !isCalendarDate(value.followUpDate))) ||
    (value.nextAction !== undefined && (!isString(value.nextAction) || !value.nextAction.trim() || Array.from(value.nextAction).length > 200))) {
    throw new Error("Invalid application follow-up response.");
  }

  if (
    !isString(id) ||
    !isString(company) ||
    !isString(position) ||
    !isApplicationStatus(status) ||
    !isString(createdAt) ||
    !isString(updatedAt)
  ) {
    throw new Error("Invalid application response.");
  }

  return {
    id,
    company,
    position,
    status,
    createdAt,
    updatedAt,
    ...(isString(value.jobDescription) ? { jobDescription: value.jobDescription } : {}),
    ...(isString(value.jobDescriptionSourceUrl) ? { jobDescriptionSourceUrl: value.jobDescriptionSourceUrl } : {}),
    ...(isString(value.jobDescriptionCapturedAt) ? { jobDescriptionCapturedAt: value.jobDescriptionCapturedAt } : {}),
    ...(isString(value.applicationDeadline) ? { applicationDeadline: value.applicationDeadline } : {}),
    ...(isString(value.nextAction) ? { nextAction: value.nextAction } : {}),
    ...(isString(value.followUpDate) ? { followUpDate: value.followUpDate } : {}),
    ...(isString(value.location) ? { location: value.location } : {}),
    ...(isString(value.jobUrl) ? { jobUrl: value.jobUrl } : {}),
    ...(isString(value.notes) ? { notes: value.notes } : {}),
    ...(isString(value.appliedAt) ? { appliedAt: value.appliedAt } : {}),
  };
}

function parseListResponse(value: unknown): ApplicationListResponse {
  if (!isRecord(value) || !Array.isArray(value.data) || !isRecord(value.pagination)) {
    throw new Error("Invalid application list response.");
  }

  const { page, limit, total, totalPages } = value.pagination;

  if (!isNumber(page) || !isNumber(limit) || !isNumber(total) || !isNumber(totalPages)) {
    throw new Error("Invalid application pagination response.");
  }

  return {
    data: value.data.map(parseApplication),
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
  };
}

function parseStats(value: unknown): ApplicationStats {
  if (!isRecord(value) || !isRecord(value.countsByStatus)) {
    throw new Error("Invalid application stats response.");
  }

  const { total, active, interviews, offers } = value;
  if (!isNumber(total) || !isNumber(active) || !isNumber(interviews) || !isNumber(offers)) {
    throw new Error("Invalid application stats response.");
  }

  const { countsByStatus } = value;
  const counts = applicationStatuses.reduce<ApplicationStats["countsByStatus"]>(
    (result, status) => {
      const count = countsByStatus[status];
      if (!isNumber(count)) throw new Error("Invalid application stats response.");
      return {
        ...result,
        [status]: count,
      };
    },
    {
      saved: 0,
      applied: 0,
      screening: 0,
      assessment: 0,
      interview: 0,
      offer: 0,
      rejected: 0,
      withdrawn: 0,
    },
  );

  return {
    active,
    countsByStatus: counts,
    interviews,
    offers,
    total,
  };
}

function toSearchParams(params: ApplicationListParams): string {
  const searchParams = new URLSearchParams();
  if (params.followUp !== undefined) searchParams.set("followUp", params.followUp);
  if (params.today !== undefined) searchParams.set("today", params.today);

  if (Array.isArray(params.status)) {
    for (const status of params.status) {
      searchParams.append("status", status);
    }
  } else if (params.status !== undefined) {
    searchParams.set("status", params.status);
  }
  if (params.search !== undefined && params.search.trim()) {
    searchParams.set("search", params.search.trim());
  }
  if (params.sortBy !== undefined) searchParams.set("sortBy", params.sortBy);
  if (params.sortOrder !== undefined) searchParams.set("sortOrder", params.sortOrder);
  if (params.page !== undefined) searchParams.set("page", String(params.page));
  if (params.limit !== undefined) searchParams.set("limit", String(params.limit));

  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

export async function listApplicationsRequest(
  params: ApplicationListParams,
  signal?: AbortSignal,
): Promise<ApplicationListResponse> {
  const response = await apiRequest<unknown>(
    `/api/applications${toSearchParams(params)}`,
    { signal },
  );

  return parseListResponse(response);
}

export async function getApplicationStatsRequest(
  signal?: AbortSignal,
): Promise<ApplicationStats> {
  const response = await apiRequest<unknown>("/api/applications/stats", { signal });
  return parseStats(response);
}

export async function getApplicationsExportRequest(signal?: AbortSignal): Promise<ApplicationExport> {
  const response = await apiRequest<unknown>("/api/applications/export", { signal });
  if (
    !isRecord(response) || response.schemaVersion !== 1 ||
    !isString(response.exportedAt) || !/^\d{4}-\d{2}-\d{2}T/.test(response.exportedAt) ||
    !Number.isFinite(Date.parse(response.exportedAt)) || !Array.isArray(response.applications)
  ) {
    throw new Error("Invalid application export.");
  }
  return {
    schemaVersion: 1,
    exportedAt: response.exportedAt,
    applications: response.applications.map(parseApplication),
  };
}

export async function getApplicationRequest(
  id: string,
  signal?: AbortSignal,
): Promise<JobApplication> {
  const response = await apiRequest<unknown>(`/api/applications/${id}`, { signal });
  return parseApplication(response);
}

export async function createApplicationRequest(
  input: ApplicationFormInput,
): Promise<JobApplication> {
  const response = await apiRequest<unknown>("/api/applications", {
    body: input,
    method: "POST",
  });
  return parseApplication(response);
}

export async function updateApplicationRequest({
  id,
  input,
}: {
  id: string;
  input: Partial<ApplicationFormInput>;
}): Promise<JobApplication> {
  const response = await apiRequest<unknown>(`/api/applications/${id}`, {
    body: input,
    method: "PATCH",
  });
  return parseApplication(response);
}

export async function deleteApplicationRequest(id: string): Promise<void> {
  await apiRequest<null>(`/api/applications/${id}`, {
    method: "DELETE",
  });
}
