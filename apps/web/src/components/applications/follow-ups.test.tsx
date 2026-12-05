import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { FollowUps } from "./follow-ups";
import { parseApplication } from "../../lib/application-api";
import { isCalendarDate, localCalendarDate } from "../../lib/follow-up-dates";

const row = { id: "fixture-1", company: "Fixture One", position: "Engineer", status: "applied", nextAction: "Email recruiter", followUpDate: "2026-12-05", createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z" };
const list = (data: unknown[] = [], page = 1, total = data.length) => ({ data, pagination: { page, limit: 5, total, totalPages: Math.ceil(total / 5) } });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  vi.stubEnv("VITE_API_URL", "http://localhost:3000");
  vi.setSystemTime(new Date(2026, 11, 5, 12));
});
afterEach(() => { vi.useRealTimers(); });

function show(handler: (url: string) => Promise<Response>, onExpiredSession = vi.fn()) {
  const fetchMock = vi.fn(handler);
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const onOpen = vi.fn();
  const view = render(<QueryClientProvider client={client}><FollowUps onOpen={onOpen} onExpiredSession={onExpiredSession} /></QueryClientProvider>);
  return { fetchMock, client, onOpen, ...view };
}

it("shows a pending state then the empty due queue with the device's calendar date", async () => {
  let complete!: (value: Response) => void;
  const { fetchMock } = show(() => new Promise((resolve) => { complete = resolve; }));
  expect(screen.getByRole("status").textContent).toBe("Loading follow-ups...");
  await act(async () => { complete(json(list())); });
  expect(await screen.findByText("No follow-ups due.")).not.toBeNull();
  const url = new URL(fetchMock.mock.calls[0]![0]);
  expect(Object.fromEntries(url.searchParams)).toEqual({ followUp: "due", today: "2026-12-05", sortBy: "followUpDate", sortOrder: "asc", page: "1", limit: "5" });
});

it("keeps pagination mounted during page changes and returns from an emptied last page", async () => {
  let complete!: (value: Response) => void;
  let pageTwoCalls = 0;
  const { client, onOpen } = show(async (url) => {
    if (new URL(url).searchParams.get("page") === "2") {
      if (++pageTwoCalls === 1) return new Promise((resolve) => { complete = resolve; });
      return json(list([], 2, 5));
    }
    return json(list([row], 1, 6));
  });
  await screen.findByText("Email recruiter");
  await userEvent.click(screen.getByRole("button", { name: "Manage follow-up for Fixture One" }));
  expect(onOpen).toHaveBeenCalledWith("fixture-1");
  const next = screen.getByRole("button", { name: "Next" });
  await userEvent.click(next);
  expect(screen.getByRole("button", { name: "Next" })).toBe(next);
  expect((next as HTMLButtonElement).disabled).toBe(true);
  await act(async () => { complete(json(list([{ ...row, id: "fixture-2", company: "Fixture Two" }], 2, 6))); });
  await screen.findByRole("button", { name: "Manage follow-up for Fixture Two" });
  await act(async () => { await client.invalidateQueries(); });
  await screen.findByRole("button", { name: "Manage follow-up for Fixture One" });
  expect(screen.getByText("Page 1 of 2")).not.toBeNull();
});

it("shows a failed read, retries it, and reports session expiry", async () => {
  let attempts = 0;
  const expired = vi.fn();
  show(async () => ++attempts === 1 ? json({ error: "Temporarily unavailable" }, 503) : json({ error: "Session expired" }, 401), expired);
  expect((await screen.findByRole("alert")).textContent).toContain("Temporarily unavailable");
  await userEvent.click(screen.getByRole("button", { name: "Retry follow-ups" }));
  await waitFor(() => expect(expired).toHaveBeenCalledOnce());
});

it("preserves date-only fields and rejects malformed follow-up responses", () => {
  expect(parseApplication(row)).toMatchObject({ nextAction: "Email recruiter", followUpDate: "2026-12-05" });
  for (const followUpDate of ["2026-02-29", "2026-12-05T00:00:00Z", null, 123]) {
    expect(() => parseApplication({ ...row, followUpDate })).toThrow("Invalid application follow-up response");
  }
  expect(localCalendarDate(new Date(2026, 11, 5, 23, 59))).toBe("2026-12-05");
  expect(localCalendarDate(new Date(2026, 11, 6, 0, 0))).toBe("2026-12-06");
  expect(isCalendarDate("2028-02-29")).toBe(true);
  expect(isCalendarDate("0001-01-01")).toBe(true);
  expect(isCalendarDate("9999-12-31")).toBe(true);
  expect(isCalendarDate("0000-01-01")).toBe(false);
});
