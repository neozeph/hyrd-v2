export const APPLICATION_STATUSES = [
  "saved",
  "applied",
  "screening",
  "interview",
  "assessment",
  "offer",
  "rejected",
  "withdrawn",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export interface UpdateApplicationInput {
  jobDescription?: string | null | undefined;
  jobDescriptionSourceUrl?: string | null | undefined;
  applicationDeadline?: string | null | undefined;
  nextAction?: string | null | undefined;
  followUpDate?: string | null | undefined;
  company?: string | undefined;
  position?: string | undefined;
  status?: ApplicationStatus | undefined;
  location?: string | null | undefined;
  jobUrl?: string | null | undefined;
  notes?: string | null | undefined;
  appliedAt?: string | null | undefined;
}

export interface JobApplication {
  jobDescription?: string | undefined;
  jobDescriptionSourceUrl?: string | undefined;
  jobDescriptionCapturedAt?: string | undefined;
  applicationDeadline?: string | undefined;
  nextAction?: string | undefined;
  followUpDate?: string | undefined;
  id: string;
  company: string;
  position: string;
  status: ApplicationStatus;
  location?: string | undefined;
  jobUrl?: string | undefined;
  notes?: string | undefined;
  appliedAt?: string | undefined;
  createdAt: string;
  updatedAt: string;
}

export interface CreateApplicationInput {
  jobDescription?: string | undefined;
  jobDescriptionSourceUrl?: string | undefined;
  applicationDeadline?: string | undefined;
  nextAction?: string | undefined;
  followUpDate?: string | undefined;
  company: string;
  position: string;
  status?: ApplicationStatus | undefined;
  location?: string | undefined;
  jobUrl?: string | undefined;
  notes?: string | undefined;
  appliedAt?: string | undefined;
}

export interface ApplicationPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApplicationExport {
  schemaVersion: 1;
  exportedAt: string;
  applications: JobApplication[];
}

export interface ApplicationListResult {
  data: JobApplication[];
  pagination: ApplicationPagination;
}

export type ApplicationStatusCounts = Record<ApplicationStatus, number>;

export interface ApplicationStats {
  total: number;
  active: number;
  interviews: number;
  offers: number;
  countsByStatus: ApplicationStatusCounts;
}
