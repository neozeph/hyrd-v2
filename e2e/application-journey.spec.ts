import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test as base, expect, type Page } from "@playwright/test";
import { prisma } from "../apps/api/src/lib/prisma.js";

type Account = { email: string; password: string };
const test = base.extend<{ account: Account; localNetwork: void }>({
  account: async ({}, use) => {
    const account = {
      email: `browser-${randomUUID()}@example.com`,
      password: `Fictional!${randomUUID()}`,
    };
    try {
      await use(account);
    } finally {
      await prisma.user.deleteMany({ where: { email: account.email } });
    }
  },
  localNetwork: [async ({ context }, use) => {
    const unexpected = new Set<string>();
    await context.route("**/*", async (route) => {
      const origin = new URL(route.request().url()).origin;
      if (["http://127.0.0.1:4173", "http://127.0.0.1:3100"].includes(origin)) {
        await route.continue();
      } else {
        unexpected.add(origin);
        await route.abort();
      }
    });
    await use();
    expect([...unexpected], "Browser tests must not contact external services").toEqual([]);
  }, { auto: true }],
});

test.afterAll(async () => { await prisma.$disconnect(); });

async function register(page: Page, account: Account) {
  await page.goto("/register");
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("Browser Tester");
  await page.getByRole("textbox", { name: "Email", exact: true }).fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page.getByLabel("Confirm password", { exact: true }).fill(account.password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Get HYRD", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("region", { name: "Application summary" })).toBeVisible();
}

async function expectCount(page: Page, label: string, value: number) {
  const card = page.getByRole("region", { name: "Application summary" })
    .locator("article").filter({ hasText: label });
  await expect(card.getByText(String(value), { exact: true })).toBeVisible();
}

test("registers, persists CRUD, refreshes dashboard counts, and logs in/out", async ({ page, account }) => {
  await register(page, account);
  await expectCount(page, "Total applications", 0);
  await page.getByRole("button", { name: "Add application", exact: true }).first().click();
  await page.getByRole("textbox", { name: "Position", exact: true }).fill("Browser Test Engineer");
  await page.getByRole("textbox", { name: "Company", exact: true }).fill("Fictional Company");
  await page.getByRole("dialog").getByRole("button", { name: "Add application", exact: true }).click();
  await expectCount(page, "Total applications", 1);
  await page.getByRole("button", { name: "View Details", exact: true }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("combobox", { name: "Status", exact: true }).selectOption("interview");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expectCount(page, "Interviews", 1);
  await page.getByRole("button", { name: "Close application modal", exact: true }).click();

  await page.reload();
  await expectCount(page, "Interviews", 1);
  await page.getByRole("link", { name: "Applications", exact: true }).click();
  await expect(page).toHaveURL(/\/applications$/);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Applications", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Browser Test Engineer", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Logout", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole("textbox", { name: "Email", exact: true }).fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Enter HYRD", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Browser Test Engineer", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await expect(page).toHaveURL(/\/settings$/);
  const downloadStarted = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export applications (JSON)", exact: true }).click();
  const download = await downloadStarted;
  expect(download.suggestedFilename()).toMatch(/^hyrd-applications-\d{4}-\d{2}-\d{2}\.json$/);
  const downloadedPath = await download.path();
  expect(downloadedPath).not.toBeNull();
  const exported = JSON.parse(await readFile(downloadedPath!, "utf8"));
  expect(exported.schemaVersion).toBe(1);
  expect(exported.applications).toHaveLength(1);
  expect(exported.applications[0]).toMatchObject({
    company: "Fictional Company", position: "Browser Test Engineer", status: "interview",
  });
  expect(exported.applications[0]).not.toHaveProperty("userId");
  await page.getByRole("link", { name: "Applications", exact: true }).click();
  await expect(page).toHaveURL(/\/applications$/);
  await page.getByRole("button", { name: "View Details", exact: true }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Delete application", exact: true }).click();
  await expect(page.getByRole("heading", { name: "No applications yet", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Overview", exact: true }).click();
  await expectCount(page, "Total applications", 0);
  await expectCount(page, "Interviews", 0);
});

test.describe("follow-up planning", () => {
  test.use({ timezoneId: "America/Los_Angeles" });
  test("plans, becomes due at local midnight, reschedules, persists, exports, and clears a follow-up", async ({ page, account }) => {
    await page.clock.install({ time: new Date("2026-12-06T07:59:30.000Z") });
    await register(page, account);
    const queue = page.getByRole("region", { name: "Follow-ups" });
    await expect(queue.getByText("No follow-ups due.", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Add application", exact: true }).first().click();
    await page.getByLabel("Position", { exact: true }).fill("Follow-up Engineer");
    await page.getByLabel("Company", { exact: true }).fill("Fictional Follow-up Company");
    await page.getByLabel("Next action", { exact: true }).fill("Email the recruiter");
    await page.getByLabel("Follow-up date", { exact: true }).fill("2026-12-06");
    await page.getByRole("dialog").getByRole("button", { name: "Add application", exact: true }).click();
    await expectCount(page, "Total applications", 1);
    await expect(queue.getByText("No follow-ups due.", { exact: true })).toBeVisible();
    await page.clock.fastForward(65_000);
    await expect(queue.getByText("Email the recruiter", { exact: true })).toBeVisible();
    await expect(queue.getByText("Due today", { exact: true })).toBeVisible();
    await page.clock.fastForward(24 * 60 * 60 * 1000);
    await expect(queue.getByText("Overdue", { exact: true })).toBeVisible();
    await queue.getByRole("button", { name: "Manage follow-up for Fictional Follow-up Company" }).click();
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByLabel("Follow-up date", { exact: true }).fill("2026-12-10");
    await page.getByRole("button", { name: "Save changes", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Application details", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Close application modal", exact: true }).click();
    await expect(queue).toBeFocused();
    await expect(queue.getByText("No follow-ups due.", { exact: true })).toBeVisible();
    await page.reload();
    await expect(queue.getByText("No follow-ups due.", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "View Details", exact: true }).click();
    await expect(page.getByRole("dialog").getByText("2026-12-10", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Close application modal", exact: true }).click();
    await page.getByRole("link", { name: "Settings", exact: true }).click();
    const started = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export applications (JSON)", exact: true }).click();
    const exported = JSON.parse(await readFile((await (await started).path())!, "utf8"));
    expect(exported.applications[0]).toMatchObject({ nextAction: "Email the recruiter", followUpDate: "2026-12-10" });
    await page.getByRole("link", { name: "Overview", exact: true }).click();
    await page.getByRole("button", { name: "View Details", exact: true }).click();
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByRole("button", { name: "Clear follow-up", exact: true }).click();
    await page.getByRole("button", { name: "Save changes", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Application details", exact: true })).toBeVisible();
    const owner = await prisma.user.findUniqueOrThrow({ where: { email: account.email } });
    const application = await prisma.jobApplication.findFirstOrThrow({ where: { userId: owner.id } });
    expect(application.followUpDate).toBeNull();
    expect(application.nextAction).toBeNull();
  });
});

test("saves a literal job description with independent source, capture time, deadline, export, and clear", async ({ page, account }) => {
  await register(page, account);
  const description = '  Role requirements\n\n<img id="snapshot-injected" src="https://example.com/should-not-load">\n<script>literal</script>  ';
  await page.getByRole("button", { name: "Add application", exact: true }).first().click();
  await page.getByLabel("Position", { exact: true }).fill("Snapshot Engineer");
  await page.getByLabel("Company", { exact: true }).fill("Fictional Snapshot Company");
  await page.getByLabel("Job URL", { exact: true }).fill("https://example.com/current");
  await page.getByLabel("Job description", { exact: true }).fill(description);
  await page.getByLabel("Description source URL", { exact: true }).fill("https://example.com/original");
  await page.getByLabel("Application deadline", { exact: true }).fill("2028-02-29");
  await page.getByRole("dialog").getByRole("button", { name: "Add application", exact: true }).click();
  await expectCount(page, "Total applications", 1);
  await page.getByRole("button", { name: "View Details", exact: true }).click();
  const snapshot = page.getByRole("region", { name: "Saved job description" });
  await expect(snapshot).toBeVisible();
  expect(await snapshot.locator("pre").textContent()).toBe(description);
  expect(await page.locator("#snapshot-injected").count()).toBe(0);
  const captured = await snapshot.locator("time").getAttribute("datetime");
  expect(Number.isFinite(Date.parse(captured!))).toBe(true);
  await expect(snapshot.getByRole("link", { name: "https://example.com/original", exact: true })).toHaveAttribute("href", "https://example.com/original");
  await expect(page.getByRole("dialog").getByText("2028-02-29", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Job URL", { exact: true }).fill("https://example.com/current-changed");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Application details", exact: true })).toBeVisible();
  await expect(snapshot.locator("time")).toHaveAttribute("datetime", captured!);
  await expect(snapshot.getByRole("link", { name: "https://example.com/original", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close application modal", exact: true }).click();
  await page.reload();
  await page.getByRole("button", { name: "View Details", exact: true }).click();
  expect(await snapshot.locator("pre").textContent()).toBe(description);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Job description", { exact: true }).fill("Replacement description\nSecond line");
  await page.getByLabel("Description source URL", { exact: true }).fill("https://example.com/replacement");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Application details", exact: true })).toBeVisible();
  const replacementCapture = await snapshot.locator("time").getAttribute("datetime");
  expect(Date.parse(replacementCapture!)).toBeGreaterThan(Date.parse(captured!));
  await page.getByRole("button", { name: "Close application modal", exact: true }).click();
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  const started = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export applications (JSON)", exact: true }).click();
  const exported = JSON.parse(await readFile((await (await started).path())!, "utf8"));
  expect(exported.applications[0]).toMatchObject({ jobDescription: "Replacement description\nSecond line", jobDescriptionSourceUrl: "https://example.com/replacement", jobDescriptionCapturedAt: replacementCapture, applicationDeadline: "2028-02-29" });
  await page.getByRole("link", { name: "Overview", exact: true }).click();
  await page.getByRole("button", { name: "View Details", exact: true }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Clear saved description", exact: true }).click();
  await page.getByLabel("Application deadline", { exact: true }).fill("");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Application details", exact: true })).toBeVisible();
  await expect(snapshot).not.toBeVisible();
  const owner = await prisma.user.findUniqueOrThrow({ where: { email: account.email } });
  const saved = await prisma.jobApplication.findFirstOrThrow({ where: { userId: owner.id } });
  expect(saved.jobDescription).toBeNull();
  expect(saved.jobDescriptionSourceUrl).toBeNull();
  expect(saved.jobDescriptionCapturedAt).toBeNull();
  expect(saved.applicationDeadline).toBeNull();
});

test("keeps registration and the beta notice reachable on narrow and short screens", async ({ page }) => {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 500 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/register");
    const heading = page.getByRole("heading", { name: "Create your workspace" });
    await heading.scrollIntoViewIfNeeded();
    const headingBox = await heading.boundingBox();
    expect(headingBox).not.toBeNull();
    expect(headingBox!.y).toBeGreaterThanOrEqual(0);
    const notice = page.getByRole("complementary", { name: "Limited beta" });
    await notice.scrollIntoViewIfNeeded();
    await expect(notice).toContainText("no password recovery yet");
    const noticeBox = await notice.boundingBox();
    expect(noticeBox).not.toBeNull();
    expect(noticeBox!.y).toBeGreaterThanOrEqual(0);
    // Scroll offsets round to pixels while element boxes can retain fractional pixels.
    expect(Math.round(noticeBox!.y + noticeBox!.height)).toBeLessThanOrEqual(viewport.height);
    const submit = page.getByRole("button", { name: "Get HYRD", exact: true });
    await submit.scrollIntoViewIfNeeded();
    const submitBox = await submit.boundingBox();
    expect(submitBox).not.toBeNull();
    expect(submitBox!.y).toBeGreaterThanOrEqual(0);
    expect(Math.round(submitBox!.y + submitBox!.height)).toBeLessThanOrEqual(viewport.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
  }
});

test("reauthenticates before deleting the account and its application data", async ({ page, account }) => {
  await register(page, account);
  const owner = await prisma.user.findUniqueOrThrow({ where: { email: account.email } });
  await prisma.jobApplication.create({ data: { userId: owner.id, company: "Disposable deletion fixture", position: "Engineer" } });
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  const open = page.getByRole("button", { name: "Delete account", exact: true });
  await open.click();
  const dialog = page.getByRole("dialog", { name: "Permanently delete your account?" });
  await expect(dialog.getByRole("button", { name: "Cancel", exact: true })).toBeFocused();
  await dialog.getByLabel("Current password", { exact: true }).fill("Discard this password");
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(open).toBeFocused();
  await open.click();
  await expect(dialog.getByLabel("Current password", { exact: true })).toHaveValue("");
  const submit = dialog.getByRole("button", { name: "Permanently delete account", exact: true });
  await expect(submit).toBeDisabled();
  await dialog.getByLabel("Current password", { exact: true }).fill("WrongPassword123!");
  await dialog.getByLabel("Type DELETE to confirm", { exact: true }).fill("DELETE");
  await submit.click();
  await expect(dialog.getByRole("alert")).toContainText("Current password is incorrect");
  await expect(page).toHaveURL(/\/settings$/);
  expect(await prisma.user.findUnique({ where: { id: owner.id } })).not.toBeNull();
  await dialog.getByLabel("Current password", { exact: true }).fill(account.password);
  await submit.click();
  await expect(page).toHaveURL(/\/login$/);
  expect(await prisma.user.findUnique({ where: { id: owner.id } })).toBeNull();
  expect(await prisma.jobApplication.count({ where: { userId: owner.id } })).toBe(0);
  expect(await prisma.session.count({ where: { userId: owner.id } })).toBe(0);
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/login$/);
});

test("redirects to login after a real database session expires", async ({ page, account }) => {
  await register(page, account);
  const expired = await prisma.session.updateMany({
    where: { user: { email: account.email } },
    data: { expiresAt: new Date(0) },
  });
  expect(expired.count).toBe(1);
  await page.reload();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Welcome back", exact: true })).toBeVisible();
});

test("shows a failed-read state and retries against the real API", async ({ page, account }) => {
  await register(page, account);
  await page.route("**/api/applications/stats", (route) => route.fulfill({
    status: 500,
    contentType: "application/json",
    body: JSON.stringify({ error: "Injected browser-test failure" }),
  }));
  await page.reload();
  await expect(page.getByRole("heading", { name: "Applications could not load", exact: true })).toBeVisible();
  await page.unroute("**/api/applications/stats");
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expectCount(page, "Total applications", 0);
});
