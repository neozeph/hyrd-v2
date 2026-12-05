import { useEffect, useMemo, useRef, useState } from "react";

import { statusLabels } from "../../data/applications";
import { ApiError } from "../../lib/api-error";
import {
  apiDateTimeToDateInput,
  dateInputToApiDateTime,
  formatApplicationDate,
} from "../../lib/application-dates";
import type { ApplicationFormInput } from "../../lib/application-api";
import {
  useCreateApplicationMutation,
  useDeleteApplicationMutation,
  useApplicationDetailQuery,
  useUpdateApplicationMutation,
} from "../../lib/application-queries";
import type { ApplicationStatus, JobApplication } from "../../types/application";
import { applicationStatuses } from "../../types/application";
import { SignatureButton } from "../public/signature-cta";
import { Icon } from "../ui/icons";
import { StatusLabel } from "./status-label";
import { isCalendarDate } from "../../lib/follow-up-dates";

type DrawerMode = "create" | "view" | "edit" | "delete";

type FormState = {
  jobDescription: string;
  jobDescriptionSourceUrl: string;
  applicationDeadline: string;
  nextAction: string;
  followUpDate: string;
  appliedDate: string;
  company: string;
  jobUrl: string;
  location: string;
  notes: string;
  position: string;
  status: ApplicationStatus;
};

const emptyForm: FormState = {
  jobDescription: "",
  jobDescriptionSourceUrl: "",
  applicationDeadline: "",
  nextAction: "",
  followUpDate: "",
  appliedDate: "",
  company: "",
  jobUrl: "",
  location: "",
  notes: "",
  position: "",
  status: "saved",
};
const fieldClass =
  "mt-1 h-10 w-full border border-hyrd-border bg-white px-3 text-sm text-hyrd-text outline-none transition hover:border-hyrd-navy/35 focus:border-hyrd-navy focus:ring-3 focus:ring-[#17233c24] disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-hyrd-muted";
const selectClass = `${fieldClass} appearance-none pr-9`;
const textareaClass =
  "mt-1 min-h-24 w-full border border-hyrd-border bg-white px-3 py-2 text-sm text-hyrd-text outline-none transition hover:border-hyrd-navy/35 focus:border-hyrd-navy focus:ring-3 focus:ring-[#17233c24] disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-hyrd-muted";
const labelClass = "block text-sm font-medium text-hyrd-text";

function formFromApplication(application: JobApplication): FormState {
  return {
    jobDescription: application.jobDescription ?? "",
    jobDescriptionSourceUrl: application.jobDescriptionSourceUrl ?? "",
    applicationDeadline: application.applicationDeadline ?? "",
    nextAction: application.nextAction ?? "",
    followUpDate: application.followUpDate ?? "",
    appliedDate: apiDateTimeToDateInput(application.appliedAt),
    company: application.company,
    jobUrl: application.jobUrl ?? "",
    location: application.location ?? "",
    notes: application.notes ?? "",
    position: application.position,
    status: application.status,
  };
}

function optionalValue(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

function createPayload(form: FormState): ApplicationFormInput {
  return {
    ...(form.jobDescription ? { jobDescription: form.jobDescription } : {}),
    ...(optionalValue(form.jobDescriptionSourceUrl) ? { jobDescriptionSourceUrl: optionalValue(form.jobDescriptionSourceUrl) } : {}),
    ...(form.applicationDeadline ? { applicationDeadline: form.applicationDeadline } : {}),
    ...(optionalValue(form.nextAction) ? { nextAction: optionalValue(form.nextAction) } : {}),
    ...(form.followUpDate ? { followUpDate: form.followUpDate } : {}),
    company: form.company.trim(),
    position: form.position.trim(),
    status: form.status,
    ...(optionalValue(form.location) ? { location: optionalValue(form.location) } : {}),
    ...(optionalValue(form.jobUrl) ? { jobUrl: optionalValue(form.jobUrl) } : {}),
    ...(optionalValue(form.notes) ? { notes: optionalValue(form.notes) } : {}),
    ...(dateInputToApiDateTime(form.appliedDate)
      ? { appliedAt: dateInputToApiDateTime(form.appliedDate) }
      : {}),
  };
}

function updatePayload(
  form: FormState,
  original: JobApplication,
): Partial<ApplicationFormInput> {
  const originalForm = formFromApplication(original);
  const payload: Partial<ApplicationFormInput> = {};
  if (form.jobDescription !== originalForm.jobDescription || form.jobDescriptionSourceUrl.trim() !== originalForm.jobDescriptionSourceUrl) {
    payload.jobDescription = form.jobDescription || null;
    payload.jobDescriptionSourceUrl = form.jobDescription ? optionalValue(form.jobDescriptionSourceUrl) ?? null : null;
  }
  if (form.applicationDeadline !== originalForm.applicationDeadline) payload.applicationDeadline = form.applicationDeadline || null;
  if (form.nextAction !== originalForm.nextAction) payload.nextAction = optionalValue(form.nextAction) ?? null;
  if (form.followUpDate !== originalForm.followUpDate) payload.followUpDate = form.followUpDate || null;

  if (form.company.trim() !== originalForm.company) payload.company = form.company.trim();
  if (form.position.trim() !== originalForm.position) {
    payload.position = form.position.trim();
  }
  if (form.status !== originalForm.status) payload.status = form.status;
  if (form.location !== originalForm.location) {
    payload.location = optionalValue(form.location) ?? null;
  }
  if (form.jobUrl !== originalForm.jobUrl) {
    payload.jobUrl = optionalValue(form.jobUrl) ?? null;
  }
  if (form.notes !== originalForm.notes) {
    payload.notes = form.notes.trim() || null;
  }
  if (form.appliedDate !== originalForm.appliedDate) {
    payload.appliedAt = dateInputToApiDateTime(form.appliedDate) ?? null;
  }

  return payload;
}

function validateForm(form: FormState) {
  if (form.jobDescription && !form.jobDescription.trim()) return "Job description cannot be blank.";
  if (form.jobDescription.includes("\u0000")) return "Job description cannot contain null characters.";
  if (Array.from(form.jobDescription).length > 20000) return "Job description must contain at most 20,000 characters.";
  if (form.jobDescriptionSourceUrl.trim()) {
    if (!form.jobDescription) return "Paste a job description before adding its source URL.";
    if (Array.from(form.jobDescriptionSourceUrl.trim()).length > 2000 || form.jobDescriptionSourceUrl.includes("\u0000")) return "Description source URL must be a web URL of at most 2,000 characters.";
    try {
      if (!["http:", "https:"].includes(new URL(form.jobDescriptionSourceUrl.trim()).protocol)) return "Description source URL must use HTTP or HTTPS.";
    } catch { return "Description source URL must be valid."; }
  }
  if (form.applicationDeadline && !isCalendarDate(form.applicationDeadline)) return "Application deadline must be a valid calendar date.";
  if (Array.from(form.nextAction.trim()).length > 200) return "Next action must contain at most 200 characters.";
  if (form.followUpDate && !isCalendarDate(form.followUpDate)) return "Follow-up date must be a valid calendar date.";
  if (!form.position.trim()) return "Position is required.";
  if (!form.company.trim()) return "Company is required.";
  if (form.jobUrl.trim()) {
    try {
      const url = new URL(form.jobUrl.trim());
      if (!["http:", "https:"].includes(url.protocol)) return "Job URL must be valid.";
    } catch {
      return "Job URL must be valid.";
    }
  }
  return null;
}

function errorMessage(error: unknown) {
  if (error instanceof ApiError || error instanceof Error) return error.message;
  return "Please try again.";
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="border-b border-hyrd-border py-3">
      <dt className="text-xs font-semibold uppercase text-hyrd-muted">{label}</dt>
      <dd className="mt-1 text-sm text-hyrd-text">{value}</dd>
    </div>
  );
}

type ApplicationDrawerProps = {
  applicationId: string | null;
  initialMode: "create" | "view";
  isOpen: boolean;
  onClose: () => void;
  onExpiredSession: () => void;
  onRestoreFocus?: () => void;
};

export function ApplicationDrawer({
  applicationId,
  initialMode,
  isOpen,
  onClose,
  onExpiredSession,
  onRestoreFocus,
}: ApplicationDrawerProps) {
  const [mode, setMode] = useState<DrawerMode>(initialMode);
  const [form, setForm] = useState<FormState>(
    initialMode === "create" ? emptyForm : emptyForm,
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<Element | null>(document.activeElement);
  const detailQuery = useApplicationDetailQuery(
    applicationId,
    isOpen && applicationId !== null,
  );
  const createMutation = useCreateApplicationMutation();
  const updateMutation = useUpdateApplicationMutation(applicationId ?? "");
  const deleteMutation = useDeleteApplicationMutation(applicationId ?? "");
  const application = detailQuery.data;

  useEffect(() => {
    if (!isOpen) return;
    const previousFocus = previousFocusRef.current;
    window.setTimeout(() => closeButtonRef.current?.focus(), 0);

    return () => {
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus();
      } else {
        onRestoreFocus?.();
      }
    };
  }, [isOpen, onRestoreFocus]);

  const authError =
    detailQuery.error instanceof ApiError && detailQuery.error.status === 401
      ? detailQuery.error
      : createMutation.error instanceof ApiError && createMutation.error.status === 401
        ? createMutation.error
        : updateMutation.error instanceof ApiError && updateMutation.error.status === 401
          ? updateMutation.error
          : deleteMutation.error instanceof ApiError && deleteMutation.error.status === 401
            ? deleteMutation.error
            : null;

  useEffect(() => {
    if (authError !== null) onExpiredSession();
  }, [authError, onExpiredSession]);

  const isPending =
    createMutation.isPending ||
    updateMutation.isPending ||
    deleteMutation.isPending;
  const title = useMemo(() => {
    if (mode === "create") return "Add application";
    if (mode === "edit") return "Edit application";
    if (mode === "delete") return "Delete application";
    return "Application details";
  }, [mode]);
  const isFormMode = mode === "create" || mode === "edit";
  const modalWidthClass = isFormMode ? "max-w-[620px]" : "max-w-[680px]";

  if (!isOpen) return null;

  function setField<Key extends keyof FormState>(key: Key, value: FormState[Key]) {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  }

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationError = validateForm(form);
    if (validationError !== null) {
      setFormError(validationError);
      return;
    }

    setFormError(null);
    try {
      await createMutation.mutateAsync(createPayload(form));
      setNotice("Application created.");
      onClose();
    } catch (error) {
      setFormError(errorMessage(error));
    }
  }

  async function handleUpdate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (application === undefined) return;

    const validationError = validateForm(form);
    if (validationError !== null) {
      setFormError(validationError);
      return;
    }

    const payload = updatePayload(form, application);
    if (Object.keys(payload).length === 0) {
      setFormError("Change at least one field before saving.");
      return;
    }

    setFormError(null);
    try {
      await updateMutation.mutateAsync(payload);
      setNotice("Application updated.");
      setMode("view");
    } catch (error) {
      setFormError(errorMessage(error));
    }
  }

  async function handleDelete() {
    if (applicationId === null) return;

    setFormError(null);
    try {
      await deleteMutation.mutateAsync();
      setNotice("Application deleted.");
      onClose();
    } catch (error) {
      setFormError(errorMessage(error));
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" && !isPending) onClose();
  }

  const formContent = (
    <form
      className="mt-4 grid gap-3"
      onSubmit={mode === "create" ? handleCreate : handleUpdate}
    >
      <label className={labelClass}>
        Position
        <input
          className={fieldClass}
          disabled={isPending}
          onChange={(event) => setField("position", event.target.value)}
          value={form.position}
        />
      </label>
      <label className={labelClass}>
        Company
        <input
          className={fieldClass}
          disabled={isPending}
          onChange={(event) => setField("company", event.target.value)}
          value={form.company}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelClass}>
          Location
          <input
            className={fieldClass}
            disabled={isPending}
            onChange={(event) => setField("location", event.target.value)}
            value={form.location}
          />
        </label>
        <label className={labelClass}>
          Status
          <span className="relative block">
            <select
              className={selectClass}
              disabled={isPending}
              onChange={(event) =>
                setField("status", event.target.value as ApplicationStatus)
              }
              value={form.status}
            >
              {applicationStatuses.map((status) => (
                <option key={status} value={status}>
                  {statusLabels[status]}
                </option>
              ))}
            </select>
            <Icon
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 -rotate-90 text-hyrd-muted"
              name="chevron"
            />
          </span>
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelClass}>
          Applied date
          <input
            className={fieldClass}
            disabled={isPending}
            onChange={(event) => setField("appliedDate", event.target.value)}
            type="date"
            value={form.appliedDate}
          />
        </label>
        <label className={labelClass}>
          Job URL
          <input
            className={fieldClass}
            disabled={isPending}
            onChange={(event) => setField("jobUrl", event.target.value)}
            value={form.jobUrl}
          />
        </label>
      </div>
      <fieldset className="space-y-3 border border-hyrd-border p-3" disabled={isPending}>
        <legend className="px-1 text-sm font-semibold text-hyrd-navy">Job details to keep (optional)</legend>
        <div>
          <label className={labelClass} htmlFor="application-job-description">Job description</label>
          <textarea id="application-job-description" className={textareaClass} maxLength={40000} value={form.jobDescription}
            aria-describedby="job-description-help"
            onChange={(event) => {
              const value = event.target.value;
              setForm((current) => ({ ...current, jobDescription: value, jobDescriptionSourceUrl: value ? current.jobDescriptionSourceUrl : "" }));
            }} />
        </div>
        <p id="job-description-help" className="text-xs leading-5 text-hyrd-muted">
          Paste plain text, up to 20,000 characters. {Array.from(form.jobDescription).length.toLocaleString()} / 20,000.
          Saving a changed description or source replaces the saved copy and records a new capture time. Previous copies are not kept.
        </p>
        <label className={labelClass}>
          Description source URL
          <input className={fieldClass} type="url" maxLength={4000} value={form.jobDescriptionSourceUrl}
            onChange={(event) => setField("jobDescriptionSourceUrl", event.target.value)} />
        </label>
        <p className="text-xs leading-5 text-hyrd-muted">Optional HTTP/HTTPS reference for the pasted description. HYRD does not fetch or verify this page. Changing the Job URL above does not change this source.</p>
        <button type="button" disabled={isPending || (!form.jobDescription && !form.jobDescriptionSourceUrl)}
          className="border border-hyrd-border px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-hyrd-gold disabled:opacity-50"
          onClick={() => { setForm((current) => ({ ...current, jobDescription: "", jobDescriptionSourceUrl: "" })); }}>
          Clear saved description
        </button>
        <p className="text-xs text-hyrd-muted">{mode === "create" ? "Create the application to save these details." : "Save changes to apply replacement or clearing."}</p>
        <label className={labelClass}>
          Application deadline
          <input className={fieldClass} type="date" min="0001-01-01" max="9999-12-31" value={form.applicationDeadline}
            onChange={(event) => setField("applicationDeadline", event.target.value)} />
        </label>
        <p className="text-xs leading-5 text-hyrd-muted">Date only. Confirm the exact closing time with the employer. Saving a deadline does not send reminders or submit an application.</p>
      </fieldset>
      <fieldset className="space-y-3 border border-hyrd-border p-3" disabled={isPending}>
        <legend className="px-1 text-sm font-semibold text-hyrd-navy">Follow-up plan (optional)</legend>
        <label className={labelClass}>
          Next action
          <input className={fieldClass} maxLength={200} value={form.nextAction}
            onChange={(event) => setField("nextAction", event.target.value)} />
        </label>
        <label className={labelClass}>
          Follow-up date
          <input className={fieldClass} type="date" min="0001-01-01" max="9999-12-31" value={form.followUpDate}
            onChange={(event) => setField("followUpDate", event.target.value)} />
        </label>
        <p className="text-xs leading-5 text-hyrd-muted">Set a date to show this plan on your dashboard. Due dates use your device's date. No email reminders are sent.</p>
        <button type="button" disabled={isPending || (!form.followUpDate && !form.nextAction)}
          className="border border-hyrd-border px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-hyrd-gold disabled:opacity-50"
          onClick={() => { setForm((current) => ({ ...current, nextAction: "", followUpDate: "" })); }}>
          Clear follow-up
        </button>
        <p className="text-xs text-hyrd-muted">{mode === "create" ? "Create the application to save this plan." : "Save changes to apply a reschedule or clear."}</p>
      </fieldset>
      <label className={labelClass}>
        Notes
        <textarea
          className={textareaClass}
          disabled={isPending}
          onChange={(event) => setField("notes", event.target.value)}
          value={form.notes}
        />
      </label>
      {formError ? (
        <p aria-live="polite" className="text-sm text-rose-700">
          {formError}
        </p>
      ) : null}
      <div className="flex flex-col justify-end gap-2 border-t border-hyrd-border pt-3 sm:flex-row">
        <button
          className="h-11 border border-hyrd-border px-4 text-sm font-semibold uppercase tracking-[0.08em] text-hyrd-text transition hover:border-hyrd-navy/35 hover:bg-slate-50 active:translate-y-px focus:outline-none focus:ring-2 focus:ring-hyrd-gold"
          disabled={isPending}
          onClick={() => (mode === "create" ? onClose() : setMode("view"))}
          type="button"
        >
          Cancel
        </button>
        <SignatureButton
          className="min-h-11 px-4 py-2 text-xs"
          disabled={isPending}
          type="submit"
        >
          {isPending
            ? "Saving..."
            : mode === "create"
              ? "Add application"
              : "Save changes"}
        </SignatureButton>
      </div>
    </form>
  );

  return (
    <div
      aria-labelledby="application-modal-title"
      aria-modal="true"
      className="fixed inset-0 z-50 grid place-items-center p-3 sm:p-5"
      onKeyDown={handleKeyDown}
      role="dialog"
    >
      <button
        aria-label="Close application modal backdrop"
        className="absolute inset-0 h-full w-full bg-slate-950/55 transition-opacity"
        disabled={isPending}
        onClick={onClose}
        type="button"
      />
      <section
        className={`application-modal relative max-h-[90dvh] w-full overflow-y-auto border-2 border-hyrd-navy bg-white p-4 shadow-2xl sm:p-5 ${
          modalWidthClass
        }`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-hyrd-border pb-3">
          <div>
            <p aria-live="polite" className="min-h-5 text-sm text-emerald-700">
              {notice}
            </p>
            <h2
              className="font-serif text-3xl font-semibold text-hyrd-navy"
              id="application-modal-title"
            >
              {title}
            </h2>
          </div>
          <button
            aria-label="Close application modal"
            className="grid h-9 w-9 place-items-center text-hyrd-muted transition hover:bg-slate-100 hover:text-hyrd-text active:translate-y-px focus:outline-none focus:ring-2 focus:ring-hyrd-gold"
            disabled={isPending}
            onClick={onClose}
            ref={closeButtonRef}
            type="button"
          >
            X
          </button>
        </div>

        {mode === "create" ? formContent : null}

        {mode !== "create" && detailQuery.isLoading ? (
          <div className="mt-6 space-y-3">
            {[0, 1, 2, 3, 4].map((item) => (
              <div className="h-12 animate-pulse bg-slate-100" key={item} />
            ))}
          </div>
        ) : null}

        {mode !== "create" && detailQuery.error !== null ? (
          <div className="mt-6 border border-rose-200 p-4">
            <h3 className="font-semibold text-hyrd-text">
              Application could not load
            </h3>
            <p className="mt-2 text-sm text-hyrd-muted">
              {detailQuery.error instanceof ApiError && detailQuery.error.status === 404
                ? "This application was removed or is no longer available."
                : errorMessage(detailQuery.error)}
            </p>
            <button
              className="mt-4 h-10 border border-hyrd-border px-4 text-sm font-semibold text-hyrd-text hover:bg-slate-50"
              onClick={() => void detailQuery.refetch()}
              type="button"
            >
              Retry
            </button>
          </div>
        ) : null}

        {mode === "view" && application !== undefined ? (
          <div className="mt-5">
            <div className="border border-hyrd-border p-4">
              <div className="border-b border-hyrd-border pb-4">
                <h3 className="break-words text-3xl font-bold uppercase leading-tight text-hyrd-navy">
                  {application.position}
                </h3>
                <p className="mt-2 break-words font-serif text-xl font-light text-hyrd-text">
                  {application.company}
                </p>
                <p className="mt-1 break-words font-serif text-base font-light text-hyrd-muted">
                  {application.location ?? "Location not set"}
                </p>
              </div>
              <dl className="grid gap-x-4 pt-1 sm:grid-cols-2">
                <DetailRow
                  label="Status"
                  value={<StatusLabel status={application.status} />}
                />
                <DetailRow
                  label="Applied"
                  value={formatApplicationDate(application.appliedAt)}
                />
              </dl>
              <dl>
                <DetailRow
                  label="Job URL"
                  value={
                    application.jobUrl ? (
                      <a
                        className="break-words text-hyrd-gold-dark underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-hyrd-gold"
                        href={application.jobUrl}
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        {application.jobUrl}
                      </a>
                    ) : (
                      "Not set"
                    )
                  }
                />
                <DetailRow label="Next action" value={application.nextAction ?? "Not set"} />
                <DetailRow label="Follow-up date" value={application.followUpDate ?? "Not set"} />
                <DetailRow label="Application deadline" value={application.applicationDeadline ?? "Not set"} />
                <DetailRow label="Notes" value={application.notes ?? "Not set"} />
              </dl>
            </div>
            {application.jobDescription !== undefined && application.jobDescriptionCapturedAt !== undefined ? (
              <section aria-labelledby="saved-job-description-title" className="mt-4 border border-hyrd-border p-4">
                <h3 id="saved-job-description-title" className="font-serif text-xl font-semibold text-hyrd-navy">Saved job description</h3>
                <p className="mt-2 text-xs leading-5 text-hyrd-muted">
                  Saved on <time dateTime={application.jobDescriptionCapturedAt}>{new Date(application.jobDescriptionCapturedAt).toLocaleString()}</time> (your timezone).
                  This is when you saved the text, not when the employer posted it.
                </p>
                <p className="mt-2 break-words text-sm text-hyrd-muted">
                  Source: {application.jobDescriptionSourceUrl ? (
                    <a href={application.jobDescriptionSourceUrl} target="_blank" rel="noopener noreferrer"
                      className="text-hyrd-gold-dark underline underline-offset-4 focus:outline-none focus:ring-2 focus:ring-hyrd-gold">{application.jobDescriptionSourceUrl}</a>
                  ) : "Not provided"}
                </p>
                <pre tabIndex={0} aria-label="Saved description text" className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-words border border-hyrd-border bg-[#fbfaf6] p-3 font-sans text-sm leading-6 text-hyrd-text focus:outline-none focus:ring-2 focus:ring-hyrd-gold">{application.jobDescription}</pre>
              </section>
            ) : null}
            <div className="mt-5 flex justify-end gap-2">
              <button
                className="h-10 border border-rose-200 px-4 text-sm font-semibold uppercase tracking-[0.08em] text-rose-700 transition hover:bg-rose-50 active:translate-y-px focus:outline-none focus:ring-2 focus:ring-rose-200"
                onClick={() => setMode("delete")}
                type="button"
              >
                Delete
              </button>
              <SignatureButton
                className="min-h-10 px-4 py-2 text-xs"
                onClick={() => {
                  setForm(formFromApplication(application));
                  setMode("edit");
                }}
                type="button"
              >
                Edit
              </SignatureButton>
            </div>
          </div>
        ) : null}

        {mode === "edit" ? formContent : null}

        {mode === "delete" && application !== undefined ? (
          <div className="mt-6 border border-rose-200 p-4">
            <h3 className="font-semibold text-hyrd-text">Confirm deletion</h3>
            <p className="mt-2 text-sm text-hyrd-muted">
              Delete {application.position} at {application.company}? This cannot
              be undone.
            </p>
            {formError ? (
              <p aria-live="polite" className="mt-3 text-sm text-rose-700">
                {formError}
              </p>
            ) : null}
            <div className="mt-5 flex justify-end gap-2">
              <button
                className="h-10 border border-hyrd-border px-4 text-sm font-semibold uppercase tracking-[0.08em] text-hyrd-text transition hover:border-hyrd-navy/35 hover:bg-slate-50 active:translate-y-px focus:outline-none focus:ring-2 focus:ring-hyrd-gold"
                disabled={isPending}
                onClick={() => setMode("view")}
                type="button"
              >
                Cancel
              </button>
              <button
                className="h-10 bg-rose-700 px-4 text-sm font-semibold uppercase tracking-[0.08em] text-white transition hover:bg-rose-800 active:translate-y-px focus:outline-none focus:ring-2 focus:ring-rose-200 disabled:opacity-60"
                disabled={isPending}
                onClick={handleDelete}
                type="button"
              >
                {isPending ? "Deleting..." : "Delete application"}
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
