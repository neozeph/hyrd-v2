import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { renderApp } from "../test/auth-test-utils";
import { queryClient } from "../lib/query-client";
import { applicationQueryKeys } from "../lib/application-queries";
import { clearCsrfToken } from "../lib/api-client";

const user = { id: "deletion-user", name: "Deletion Tester", email: "delete@example.com", createdAt: "2026-12-01T00:00:00.000Z" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

function mockDeletion(handler: () => Promise<Response>) {
  const fetchMock = vi.fn((url: string) => {
    if (url.endsWith("/api/auth/me")) return Promise.resolve(json({ user }));
    if (url.endsWith("/api/auth/csrf")) return Promise.resolve(json({ csrfToken: "fictional-csrf" }));
    if (url.endsWith("/api/auth/account")) return handler();
    throw new Error(`Unexpected request: ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(() => {
  vi.stubEnv("VITE_API_URL", "http://localhost:3000");
  clearCsrfToken();
  // jsdom does not implement native modal dialogs. Focus/Escape are checked in Chromium.
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", { configurable: true, value: function (this: HTMLDialogElement) { this.setAttribute("open", ""); } });
  Object.defineProperty(HTMLDialogElement.prototype, "close", { configurable: true, value: function (this: HTMLDialogElement) { this.removeAttribute("open"); } });
});
afterEach(() => {
  queryClient.clear();
  Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  vi.restoreAllMocks();
});

async function prepare() {
  renderApp({ initialEntries: ["/settings"] });
  await userEvent.click(await screen.findByRole("button", { name: "Delete account" }));
  const dialog = within(screen.getByRole("dialog"));
  await userEvent.type(dialog.getByLabelText("Current password"), "FictionalPassword123!");
  await userEvent.type(dialog.getByLabelText("Type DELETE to confirm"), "DELETE");
  return dialog;
}

it("sends a CSRF-protected credentialed delete and clears application cache without logout", async () => {
  const fetchMock = mockDeletion(async () => new Response(null, { status: 204 }));
  const dialog = await prepare();
  queryClient.setQueryData([...applicationQueryKeys.all, "private-fixture"], { notes: "Fictional private notes" });
  await userEvent.click(dialog.getByRole("button", { name: "Permanently delete account" }));
  await screen.findByRole("heading", { name: "Welcome back" });
  expect(fetchMock).toHaveBeenCalledWith("http://localhost:3000/api/auth/account", expect.objectContaining({
    method: "DELETE", credentials: "include",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": "fictional-csrf" },
    body: JSON.stringify({ password: "FictionalPassword123!", confirmation: "DELETE" }),
  }));
  expect(queryClient.getQueryCache().findAll({ queryKey: applicationQueryKeys.all })).toHaveLength(0);
  expect(fetchMock.mock.calls.some(([url]) => url.endsWith("/api/auth/logout"))).toBe(false);
});

it("prevents duplicate submission and cancellation while deletion is pending", async () => {
  let complete!: (response: Response) => void;
  let attempts = 0;
  mockDeletion(() => { attempts++; return new Promise((resolve) => { complete = resolve; }); });
  const dialog = await prepare();
  const submit = dialog.getByRole("button", { name: "Permanently delete account" }) as HTMLButtonElement;
  await userEvent.click(submit);
  await waitFor(() => expect(attempts).toBe(1));
  expect(submit.disabled).toBe(true);
  expect((dialog.getByRole("button", { name: "Cancel" }) as HTMLButtonElement).disabled).toBe(true);
  await userEvent.click(submit);
  expect(attempts).toBe(1);
  const modal = screen.getByRole("dialog");
  const event = new Event("cancel", { cancelable: true });
  modal.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
  expect(modal.hasAttribute("open")).toBe(true);
  await act(async () => { complete(json({ error: "Current password is incorrect" }, 403)); });
  expect((await dialog.findByRole("alert")).textContent).toBe("Current password is incorrect");
  expect((dialog.getByLabelText("Current password") as HTMLInputElement).value).toBe("");
  expect(screen.getByRole("heading", { name: "Account profile" })).not.toBeNull();
});

it("explains an uncertain network outcome without retrying deletion automatically", async () => {
  let attempts = 0;
  mockDeletion(async () => { attempts++; throw new TypeError("Failed to fetch"); });
  const dialog = await prepare();
  await userEvent.click(dialog.getByRole("button", { name: "Permanently delete account" }));
  expect((await dialog.findByRole("alert")).textContent).toContain("Try signing in again to check whether your account still exists");
  expect(attempts).toBe(1);
});
