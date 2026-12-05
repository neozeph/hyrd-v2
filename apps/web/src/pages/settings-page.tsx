import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "../auth/use-auth";
import { AppShell, PageHeader } from "../components/layout/app-shell";
import { SignatureButton } from "../components/public/signature-cta";
import { formatApplicationDate } from "../lib/application-dates";
import { getApplicationsExportRequest } from "../lib/application-api";
import { ApiError } from "../lib/api-error";
import { AccountDeletion } from "../components/account-deletion";

function ReadOnlyField({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div>
      <dt className="text-xs font-bold uppercase tracking-[0.14em] text-hyrd-muted">
        {label}
      </dt>
      <dd className="mt-2 border border-hyrd-border bg-[#fbfaf6] px-3 py-2.5 text-sm text-hyrd-text">
        {value}
      </dd>
    </div>
  );
}

export function SettingsPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const exportController = useRef<AbortController | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState("");

  useEffect(() => () => { exportController.current?.abort(); }, [user?.id]);

  async function handleExport() {
    if (exportController.current !== null) return;
    const controller = new AbortController();
    exportController.current = controller;
    setIsExporting(true);
    setExportError(null);
    setExportNotice("");
    try {
      const result = await getApplicationsExportRequest(controller.signal);
      if (controller.signal.aborted) return;
      const url = URL.createObjectURL(new Blob([JSON.stringify(result)], { type: "application/json" }));
      try {
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `hyrd-applications-${result.exportedAt.slice(0, 10)}.json`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setExportNotice("Download started.");
      } finally {
        setTimeout(() => URL.revokeObjectURL(url), 0);
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof ApiError && error.status === 401) {
        await logout().catch(() => undefined);
        navigate("/login", { replace: true });
      } else {
        setExportError(error instanceof Error ? error.message : "Export failed. Please try again.");
      }
    } finally {
      exportController.current = null;
      setIsExporting(false);
    }
  }
  const displayName = user?.name?.trim() || "Not provided";
  const email = user?.email ?? "Not available";
  const createdAt = user?.createdAt
    ? formatApplicationDate(user.createdAt)
    : "Not available";

  return (
    <AppShell>
      <main className="min-w-0">
        <PageHeader title="Settings" />
        <div className="space-y-5 px-4 py-4 sm:px-7 sm:py-5">
          <section className="max-w-3xl border border-hyrd-border bg-white p-5">
            <div className="border-b border-hyrd-border pb-4">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-hyrd-gold-dark">
                Profile settings
              </p>
              <h2 className="mt-2 font-serif text-3xl font-semibold text-hyrd-navy">
                Account profile
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-hyrd-muted">
                These values come from your HYRD account. This repository does not
                currently expose a profile update endpoint, so profile fields are
                shown as read-only.
              </p>
            </div>
            <dl className="mt-5 grid gap-4 sm:grid-cols-2">
              <ReadOnlyField label="Name" value={displayName} />
              <ReadOnlyField label="Email" value={email} />
              <ReadOnlyField label="Account created" value={createdAt} />
            </dl>
          </section>
          <section className="max-w-3xl border border-hyrd-border bg-white p-5" aria-labelledby="application-export-title">
            <h2 id="application-export-title" className="font-serif text-2xl font-semibold text-hyrd-navy">
              Your application data
            </h2>
            <p className="mt-2 text-sm leading-6 text-hyrd-muted">
              Download all your applications as JSON, including notes and dates.
              This does not include your account profile or sign-in information.
              Keep the downloaded file private.
            </p>
            <p className="mt-2 text-xs leading-5 text-hyrd-muted">
              Beta limit: 1,000 applications or 5 MiB per export, with five requests per 15 minutes per IP.
              Larger exports fail without downloading a partial file.
            </p>
            <SignatureButton className="mt-4 px-4 py-2 text-sm" disabled={isExporting} onClick={() => { void handleExport(); }} type="button">
              {isExporting ? "Preparing export..." : "Export applications (JSON)"}
            </SignatureButton>
            {exportError !== null ? <p role="alert" className="mt-3 text-sm text-rose-700">{exportError}</p> : null}
            <p role="status" className="mt-3 text-sm text-hyrd-muted">{exportNotice}</p>
          </section>
          <AccountDeletion key={user?.id} disabled={isExporting} />
        </div>
      </main>
    </AppShell>
  );
}
