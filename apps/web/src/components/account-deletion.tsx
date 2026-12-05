import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "../auth/use-auth";
import { ApiError } from "../lib/api-error";

export function AccountDeletion({ disabled = false }: { disabled?: boolean }) {
  const { deleteAccount } = useAuth();
  const navigate = useNavigate();
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const pending = useRef(false);
  const active = useRef(true);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  function close() {
    if (pending.current) return;
    dialog.current?.close();
    setPassword("");
    setConfirmation("");
    setError(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || password.length === 0 || confirmation !== "DELETE") return;
    pending.current = true;
    setIsDeleting(true);
    setError(null);
    try {
      const deletedCurrentAccount = await deleteAccount({ password, confirmation: "DELETE" });
      if (active.current && deletedCurrentAccount) navigate("/login", { replace: true });
    } catch (failure) {
      if (!active.current) return;
      setPassword("");
      setError(failure instanceof ApiError && failure.status > 0
        ? failure.message
        : "Could not confirm deletion. Try signing in again to check whether your account still exists before retrying.");
    } finally {
      pending.current = false;
      if (active.current) setIsDeleting(false);
    }
  }

  return (
    <section className="max-w-3xl border border-hyrd-border bg-white p-5" aria-labelledby="account-deletion-title">
      <h2 id="account-deletion-title" className="font-serif text-2xl font-semibold text-hyrd-navy">Delete your account</h2>
      <p className="mt-2 text-sm leading-6 text-hyrd-muted">
        Permanently delete your account and all your applications. This signs you out on every device.
        Export your applications first if you want to keep a copy.
      </p>
      <button type="button" disabled={disabled} className="mt-4 border border-rose-700 px-4 py-3 text-sm font-semibold text-rose-800 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"
        onClick={() => { dialog.current?.showModal(); cancel.current?.focus(); }}>
        Delete account
      </button>
      <dialog ref={dialog} aria-labelledby="delete-account-dialog-title" aria-describedby="delete-account-description"
        className="m-auto w-[calc(100%-2rem)] max-w-lg border border-hyrd-border bg-white p-6 text-hyrd-text backdrop:bg-black/50"
        onCancel={(event) => { event.preventDefault(); close(); }}>
        <h2 id="delete-account-dialog-title" className="font-serif text-2xl font-semibold text-hyrd-navy">Permanently delete your account?</h2>
        <p id="delete-account-description" className="mt-3 text-sm leading-6 text-hyrd-muted">
          Your account, applications, and active sessions will be deleted. You cannot undo this.
          Previously downloaded files and backup copies are not removed by this action.
        </p>
        <form onSubmit={(event) => { void submit(event); }} className="mt-4 space-y-4">
          <label className="block text-sm font-semibold" htmlFor="delete-account-password">Current password
            <input id="delete-account-password" type="password" autoComplete="current-password" required maxLength={128}
              disabled={isDeleting} value={password} onChange={(event) => { setPassword(event.target.value); }}
              className="mt-2 block w-full border border-hyrd-border px-3 py-2" />
          </label>
          <label className="block text-sm font-semibold" htmlFor="delete-account-confirmation">Type DELETE to confirm
            <input id="delete-account-confirmation" autoComplete="off" required maxLength={6} spellCheck={false}
              disabled={isDeleting} value={confirmation} onChange={(event) => { setConfirmation(event.target.value); }}
              className="mt-2 block w-full border border-hyrd-border px-3 py-2" />
          </label>
          {error !== null ? <p role="alert" className="text-sm text-rose-700">{error}</p> : null}
          <p role="status" className="text-sm text-hyrd-muted">{isDeleting ? "Deleting your account..." : ""}</p>
          <div className="flex flex-wrap justify-end gap-3">
            <button ref={cancel} type="button" disabled={isDeleting} onClick={close} className="border border-hyrd-border px-4 py-3 text-sm font-semibold focus-visible:outline-2">Cancel</button>
            <button type="submit" disabled={isDeleting || password.length === 0 || confirmation !== "DELETE"}
              className="border border-rose-800 bg-rose-800 px-4 py-3 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50">
              Permanently delete account
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
