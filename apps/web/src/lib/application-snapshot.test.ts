import { expect, it } from "vitest";
import { parseApplication } from "./application-api";

const application = { id: "fixture-1", company: "Fictional Company", position: "Engineer", status: "saved", createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z" };
const snapshot = { jobDescription: "  Role\n\n<script>literal</script>  ", jobDescriptionCapturedAt: "2026-12-05T12:00:00.000Z", jobDescriptionSourceUrl: "https://example.com/source", applicationDeadline: "2028-02-29" };

it("preserves snapshot text and metadata through detail and export parsing", () => {
  expect(parseApplication({ ...application, ...snapshot })).toMatchObject(snapshot);
  const summary: Partial<typeof snapshot> = { ...snapshot };
  delete summary.jobDescription;
  expect(parseApplication({ ...application, ...summary })).toMatchObject(summary);
});

it("accepts Unicode description and source lengths within the code-point limits", () => {
  const prefix = "https://example.com/";
  const jobDescription = "😀".repeat(20000);
  const jobDescriptionSourceUrl = prefix + "😀".repeat(2000 - prefix.length);
  expect(parseApplication({ ...application, ...snapshot, jobDescription, jobDescriptionSourceUrl }))
    .toMatchObject({ jobDescription, jobDescriptionSourceUrl });
});

it.each([
  { jobDescription: "x".repeat(20001) }, { jobDescription: " " }, { jobDescription: "text\u0000tail" },
  { jobDescriptionCapturedAt: "invalid" }, { jobDescriptionCapturedAt: undefined },
  { jobDescriptionSourceUrl: "javascript:alert(1)" }, { jobDescriptionSourceUrl: "https://example.com/\u0000" },
  { applicationDeadline: "2026-02-29" }, { applicationDeadline: "2026-12-05T00:00:00Z" },
])("rejects malformed snapshot metadata %#", (invalid) => {
  expect(() => parseApplication({ ...application, ...snapshot, ...invalid })).toThrow("Invalid application snapshot response");
});
