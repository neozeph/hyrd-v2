import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderApp } from "../test/auth-test-utils";

const user = { id: "export-user", name: "Export Tester", email: "export@example.com", createdAt: "2026-12-01T00:00:00.000Z" };
const document = {
  schemaVersion: 1,
  exportedAt: "2026-12-05T12:00:00.000Z",
  applications: [{
    id: "application-1", company: "Fictional Company", position: "Engineer", status: "saved",
    notes: "My notes", createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z",
  }],
};
const createUrl = vi.fn<(blob: Blob | MediaSource) => string>(() => "blob:fictional-export");
const revokeUrl = vi.fn();

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function mockExport(handler: (options: RequestInit) => Promise<Response>) {
  const fetchMock = vi.fn((url: string, options: RequestInit = {}) => {
    if (url.endsWith("/api/auth/me")) return Promise.resolve(json({ user }));
    if (url.endsWith("/api/auth/csrf")) return Promise.resolve(json({ csrfToken: "fictional-token" }));
    if (url.endsWith("/api/auth/logout")) return Promise.resolve(new Response(null, { status: 204 }));
    if (url.endsWith("/api/applications/export")) return handler(options);
    throw new Error("Unexpected test request");
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(() => {
  vi.stubEnv("VITE_API_URL", "http://localhost:3000");
  createUrl.mockClear();
  revokeUrl.mockClear();
  vi.stubGlobal("URL", class extends URL {
    static override createObjectURL = createUrl;
    static override revokeObjectURL = revokeUrl;
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
});
afterEach(() => { vi.restoreAllMocks(); });

describe("application export", () => {
  it("downloads validated application JSON with credentials and releases the object URL", async () => {
    const fetchMock = mockExport(async () => json(document));
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click");
    renderApp({ initialEntries: ["/settings"] });
    await userEvent.click(await screen.findByRole("button", { name: "Export applications (JSON)" }));
    await waitFor(() => expect(createUrl).toHaveBeenCalledOnce());
    expect(fetchMock).toHaveBeenCalledWith("http://localhost:3000/api/applications/export", expect.objectContaining({
      credentials: "include", method: "GET", signal: expect.any(AbortSignal),
    }));
    const blob = createUrl.mock.calls[0]![0] as Blob;
    const reader = new FileReader();
    const text = await new Promise<string>((resolve) => {
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(blob);
    });
    expect(JSON.parse(text)).toEqual(document);
    const anchor = clickSpy.mock.instances[0] as HTMLAnchorElement;
    expect(anchor.download).toBe("hyrd-applications-2026-12-05.json");
    await waitFor(() => expect(revokeUrl).toHaveBeenCalledWith("blob:fictional-export"));
  });

  it.each([503, 413, 429])("shows a failure without downloading, and permits retry (%s)", async (status) => {
    let attempts = 0;
    mockExport(async () => ++attempts === 1 ? json({ error: "Export unavailable" }, status) : json(document));
    renderApp({ initialEntries: ["/settings"] });
    const button = await screen.findByRole("button", { name: "Export applications (JSON)" });
    await userEvent.click(button);
    expect((await screen.findByRole("alert")).textContent).toContain("Export unavailable");
    expect(createUrl).not.toHaveBeenCalled();
    await userEvent.click(button);
    await waitFor(() => expect(createUrl).toHaveBeenCalledOnce());
  });

  it("aborts on unmount and prevents a late download", async () => {
    let complete!: (response: Response) => void;
    let signal: AbortSignal | undefined;
    mockExport((options) => {
      signal = options.signal as AbortSignal;
      return new Promise<Response>((resolve) => { complete = resolve; });
    });
    const view = renderApp({ initialEntries: ["/settings"] });
    await userEvent.click(await screen.findByRole("button", { name: "Export applications (JSON)" }));
    expect((screen.getByRole("button", { name: "Preparing export..." }) as HTMLButtonElement).disabled).toBe(true);
    view.unmount();
    expect(signal?.aborted).toBe(true);
    await act(async () => { complete(json(document)); });
    expect(createUrl).not.toHaveBeenCalled();
  });

  it.each([
    { ...document, schemaVersion: 2 },
    { ...document, exportedAt: "invalid" },
    { ...document, applications: [{}] },
  ])("refuses malformed export data %#", async (invalid) => {
    mockExport(async () => json(invalid));
    renderApp({ initialEntries: ["/settings"] });
    await userEvent.click(await screen.findByRole("button", { name: "Export applications (JSON)" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/Invalid application/);
    expect(createUrl).not.toHaveBeenCalled();
  });

  it("returns to login when the export session has expired", async () => {
    mockExport(async () => json({ error: "Authentication required" }, 401));
    renderApp({ initialEntries: ["/settings"] });
    await userEvent.click(await screen.findByRole("button", { name: "Export applications (JSON)" }));
    expect(await screen.findByRole("heading", { name: "Welcome back" })).not.toBeNull();
    expect(createUrl).not.toHaveBeenCalled();
  });
});
