ALTER TABLE "job_applications"
ADD COLUMN "next_action" VARCHAR(200),
ADD COLUMN "follow_up_date" DATE;

CREATE INDEX "job_applications_userId_follow_up_date_idx"
ON "job_applications"("userId", "follow_up_date");
