import { Link } from "react-router";

import { PublicFooter } from "../components/public/public-footer";
import { PublicNav } from "../components/public/public-nav";
import { SignatureCTA } from "../components/public/signature-cta";

type LegalPageProps = {
  kind: "privacy" | "terms";
};

const verifiedFacts = [
  "HYRD uses your name, email address, and password to create an account and sign you in.",
  "Your password is stored as a hash rather than readable password text.",
  "HYRD uses session cookies to keep you signed in.",
  "Your applications can include company, position, status, location, job URL, notes, and application date. Add only information you need for your job search.",
  "Signing in gives you access to the applications saved to your account.",
];

const privacyOpenItems = [
  "Final data retention periods",
  "Production contact details for privacy requests",
  "Third-party processors or hosting disclosures",
  "Jurisdiction-specific privacy rights and response timelines",
];

const termsOpenItems = [
  "Legal owner or contracting entity",
  "Governing law and venue",
  "Age requirements",
  "Payment terms, if HYRD ever introduces paid plans",
  "Warranty, liability, availability, and termination language",
];

export function LegalPage({ kind }: LegalPageProps) {
  const isPrivacy = kind === "privacy";
  const title = isPrivacy ? "Privacy Policy" : "Terms & Conditions";
  const intro = isPrivacy
    ? "Learn what information your HYRD account uses and which data controls are available. This draft is not a finalized privacy policy."
    : "These terms are still being prepared. The account information below describes current features and limitations, not finalized legal terms.";
  const openItems = isPrivacy ? privacyOpenItems : termsOpenItems;

  return (
    <div className="min-h-screen bg-[#fbfaf6] text-hyrd-text">
      <PublicNav />
      <main>
        <section className="border-b border-hyrd-border bg-hyrd-navy px-4 py-16 text-white sm:px-6 lg:px-8">
          <div className="mx-auto max-w-5xl">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-hyrd-gold">
              HYRD public document
            </p>
            <h1 className="mt-5 font-serif text-5xl font-semibold leading-tight sm:text-6xl">
              {title}
            </h1>
            <p className="mt-6 max-w-3xl text-base leading-7 text-slate-200">
              {intro}
            </p>
          </div>
        </section>

        <section className="px-4 py-14 sm:px-6 lg:px-8">
          <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-[0.8fr_1.2fr]">
            <aside className="h-max border border-hyrd-border bg-white p-5">
              <p className="text-sm font-semibold uppercase tracking-[0.16em] text-hyrd-gold-dark">
                Status
              </p>
              <p className="mt-3 text-sm leading-6 text-hyrd-muted">
                Draft structure only. Unverified legal details are intentionally
                left unresolved for future review.
              </p>
              <div className="mt-5">
                <SignatureCTA className="w-full" to="/register">
                  Get HYRD
                </SignatureCTA>
              </div>
            </aside>

            <div className="space-y-7">
              <article className="legal-panel">
                <h2>How your account works</h2>
                <ul>
                  {verifiedFacts.map((fact) => (
                    <li key={fact}>{fact}</li>
                  ))}
                </ul>
              </article>

              <article className="legal-panel">
                <h2>Your data controls</h2>
                <p>
                  In <Link className="public-link" to="/settings">Settings</Link>, you can
                  download your applications as a JSON file. This includes application
                  notes and dates, but not your account profile or sign-in information.
                  Keep downloaded files private.
                </p>
                <p>
                  You can also permanently delete your account by entering your current
                  password and typing DELETE. This removes your account and applications
                  from the active database and signs you out on every device. It cannot
                  be undone. Downloaded files and backup copies are not removed by this action.
                </p>
                <p>
                  Backup retention periods and a public privacy contact are not yet
                  confirmed. Do not assume that deletion immediately removes backup copies.
                </p>
              </article>

              <article className="legal-panel">
                <h2>Account recovery is unavailable</h2>
                <p>
                  HYRD currently has no password reset or account recovery feature.
                  If you forget your password, you cannot reset it through HYRD or
                  confirm account deletion with that password. Keep your password safe
                  and export applications you need to retain.
                </p>
              </article>

              <article className="legal-panel">
                <h2>{isPrivacy ? "Privacy content pending review" : "Terms content pending review"}</h2>
                <p>
                  HYRD needs finalized wording from the project owner or legal
                  reviewer before this section can describe commitments,
                  rights, obligations, or operational practices beyond the facts
                  verified in the codebase.
                </p>
                <ul>
                  {openItems.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </article>

              <article className="legal-panel">
                <h2>Account acknowledgement</h2>
                <p>
                  The registration screen requires users to check an agreement
                  box before submitting. The current repository does not include
                  a database model for persisting consent history.
                </p>
                <p>
                  Return to the <Link className="public-link" to="/">landing page</Link>{" "}
                  or review the companion{" "}
                  <Link className="public-link" to={isPrivacy ? "/terms" : "/privacy"}>
                    {isPrivacy ? "Terms & Conditions" : "Privacy Policy"}
                  </Link>
                  .
                </p>
              </article>
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
