ALTER TABLE "job_applications"
ADD COLUMN "job_description" TEXT,
ADD COLUMN "job_description_source_url" VARCHAR(2000),
ADD COLUMN "job_description_captured_at" TIMESTAMPTZ(3),
ADD COLUMN "application_deadline" DATE,
ADD CONSTRAINT "job_application_snapshot_consistent" CHECK (
  ("job_description" IS NULL AND "job_description_source_url" IS NULL AND "job_description_captured_at" IS NULL)
  OR ("job_description" IS NOT NULL AND "job_description_captured_at" IS NOT NULL)
);
