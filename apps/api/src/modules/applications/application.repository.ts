import type {
  ApplicationExport,
  ApplicationStats,
  ApplicationListResult,
  CreateApplicationInput,
  JobApplication,
  UpdateApplicationInput,
} from "./application.types.js";
import { APPLICATION_STATUSES } from "./application.types.js";

import { prisma } from "../../lib/prisma.js";
import { toJobApplication } from "./application.mapper.js";
import type { Prisma } from "../../generated/prisma/client.js";

import type { ListApplicationsQuery } from "./application.schema.js";

export async function getApplicationExport(userId: string): Promise<ApplicationExport | undefined> {
  return prisma.$transaction(async (transaction) => {
    const document: ApplicationExport = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      applications: [],
    };
    let bytes = Buffer.byteLength(JSON.stringify(document));
    let cursor: string | undefined;

    while (true) {
      const records = await transaction.jobApplication.findMany({
        where: { userId },
        orderBy: { id: "asc" },
        take: 50,
        ...(cursor === undefined ? {} : { cursor: { id: cursor }, skip: 1 }),
        select: {
          id: true, company: true, position: true, status: true,
          location: true, jobUrl: true, notes: true, appliedAt: true,
          createdAt: true, updatedAt: true,
          nextAction: true, followUpDate: true,
          jobDescription: true, jobDescriptionSourceUrl: true, jobDescriptionCapturedAt: true, applicationDeadline: true,
        },
      });
      for (const record of records) {
        const application = toJobApplication(record);
        bytes += Buffer.byteLength(JSON.stringify(application)) + (document.applications.length > 0 ? 1 : 0);
        if (document.applications.length >= 1000 || bytes > 5 * 1024 * 1024) return undefined;
        document.applications.push(application);
      }
      if (records.length < 50) return document;
      cursor = records[records.length - 1]!.id;
    }
  }, { isolationLevel: "RepeatableRead", timeout: 10_000 });
}

export async function getAllApplications(
  userId: string,
  query: ListApplicationsQuery,
): Promise<ApplicationListResult> {
  const { status, search, sortBy, sortOrder, page, limit } = query;

  const where: Prisma.JobApplicationWhereInput = {
    userId,
    ...(query.followUp === "due" && query.today !== undefined
      ? { followUpDate: { lte: new Date(`${query.today}T00:00:00.000Z`) } } : {}),

    ...(status !== undefined
      ? {
          status: Array.isArray(status)
            ? {
                in: status,
              }
            : status,
        }
      : {}),

    ...(search !== undefined
      ? {
          OR: [
            {
              company: {
                contains: search,
                mode: "insensitive",
              },
            },
            {
              position: {
                contains: search,
                mode: "insensitive",
              },
            },
          ],
        }
      : {}),
  };

  let orderBy: Prisma.JobApplicationOrderByWithRelationInput;

  switch (sortBy) {
    case "followUpDate":
      orderBy = { followUpDate: { sort: sortOrder, nulls: "last" } };
      break;
    case "company":
      orderBy = {
        company: sortOrder,
      };
      break;

    case "appliedAt":
      orderBy = {
        appliedAt: sortOrder,
      };
      break;

    case "updatedAt":
      orderBy = {
        updatedAt: sortOrder,
      };
      break;

    default:
      orderBy = {
        createdAt: sortOrder,
      };
  }

  const [records, total] = await prisma.$transaction([
    prisma.jobApplication.findMany({
      where,
      omit: { jobDescription: true },
      orderBy: [orderBy, { id: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),

    prisma.jobApplication.count({
      where,
    }),
  ]);

  return {
    data: records.map(toJobApplication),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getApplicationStats(
  userId: string,
): Promise<ApplicationStats> {
  const statusGroups = await prisma.jobApplication.groupBy({
    by: ["status"],
    where: {
      userId,
    },
    _count: {
      status: true,
    },
  });

  const countsByStatus = APPLICATION_STATUSES.reduce(
    (counts, status) => ({
      ...counts,
      [status]: 0,
    }),
    {} as ApplicationStats["countsByStatus"],
  );

  for (const group of statusGroups) {
    countsByStatus[group.status] = group._count.status;
  }

  const rejected = countsByStatus.rejected;
  const withdrawn = countsByStatus.withdrawn;
  const total = Object.values(countsByStatus).reduce(
    (sum, count) => sum + count,
    0,
  );

  return {
    active: total - rejected - withdrawn,
    countsByStatus,
    interviews: countsByStatus.interview,
    offers: countsByStatus.offer,
    total,
  };
}

export async function addApplication(
  userId: string,
  input: CreateApplicationInput,
): Promise<JobApplication> {
  const record = await prisma.jobApplication.create({
    data: {
      userId,
      company: input.company,
      position: input.position,
      status: input.status ?? "saved",
      ...(input.jobDescription !== undefined ? {
        jobDescription: input.jobDescription,
        jobDescriptionSourceUrl: input.jobDescriptionSourceUrl ?? null,
        jobDescriptionCapturedAt: new Date(),
      } : {}),
      ...(input.applicationDeadline !== undefined ? { applicationDeadline: new Date(`${input.applicationDeadline}T00:00:00.000Z`) } : {}),
      ...(input.nextAction !== undefined ? { nextAction: input.nextAction } : {}),
      ...(input.followUpDate !== undefined ? { followUpDate: new Date(`${input.followUpDate}T00:00:00.000Z`) } : {}),

      ...(input.location !== undefined ? { location: input.location } : {}),

      ...(input.jobUrl !== undefined ? { jobUrl: input.jobUrl } : {}),

      ...(input.notes !== undefined ? { notes: input.notes } : {}),

      ...(input.appliedAt !== undefined
        ? { appliedAt: new Date(input.appliedAt) }
        : {}),
    },
  });

  return toJobApplication(record);
}

export async function findApplicationById(
  userId: string,
  id: string,
): Promise<JobApplication | undefined> {
  const record = await prisma.jobApplication.findFirst({
    where: {
      id,
      userId,
    },
  });

  return record ? toJobApplication(record) : undefined;
}

export async function updateApplicationById(
  userId: string,
  id: string,
  updates: UpdateApplicationInput,
): Promise<JobApplication | undefined> {
  const result = await prisma.jobApplication.updateMany({
    where: {
      id,
      userId,
    },

    data: {
      ...(updates.company !== undefined ? { company: updates.company } : {}),
      ...(updates.jobDescription !== undefined ? {
        jobDescription: updates.jobDescription,
        jobDescriptionSourceUrl: updates.jobDescription === null ? null : updates.jobDescriptionSourceUrl ?? null,
        jobDescriptionCapturedAt: updates.jobDescription === null ? null : new Date(),
      } : {}),
      ...(updates.applicationDeadline !== undefined ? { applicationDeadline: updates.applicationDeadline === null ? null : new Date(`${updates.applicationDeadline}T00:00:00.000Z`) } : {}),
      ...(updates.nextAction !== undefined ? { nextAction: updates.nextAction } : {}),
      ...(updates.followUpDate !== undefined ? { followUpDate: updates.followUpDate === null ? null : new Date(`${updates.followUpDate}T00:00:00.000Z`) } : {}),

      ...(updates.position !== undefined ? { position: updates.position } : {}),

      ...(updates.status !== undefined ? { status: updates.status } : {}),

      ...(updates.location !== undefined ? { location: updates.location } : {}),

      ...(updates.jobUrl !== undefined ? { jobUrl: updates.jobUrl } : {}),

      ...(updates.notes !== undefined ? { notes: updates.notes } : {}),

      ...(updates.appliedAt !== undefined
        ? updates.appliedAt === null
          ? { appliedAt: null }
          : {
              appliedAt: new Date(updates.appliedAt),
            }
        : {}),
    },
  });

  if (result.count === 0) {
    return undefined;
  }

  const updatedRecord = await prisma.jobApplication.findFirst({
    where: {
      id,
      userId,
    },
  });

  return updatedRecord ? toJobApplication(updatedRecord) : undefined;
}

export async function deleteApplicationById(
  userId: string,
  id: string,
): Promise<boolean> {
  const result = await prisma.jobApplication.deleteMany({
    where: {
      id,
      userId,
    },
  });

  return result.count > 0;
}

export async function resetApplications(): Promise<void> {
  await prisma.jobApplication.deleteMany();
}
