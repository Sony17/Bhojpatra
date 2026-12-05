import type { Metadata } from "next";
import Link from "next/link";
import PublicShell from "@/components/app/PublicShell";
import DeletionRequestForm from "@/components/legal/DeletionRequestForm";
import { Card } from "@/components/ui";

export const metadata: Metadata = {
  title: "Delete your account",
  description:
    "How to delete your Bhojpatra or Bhojpatra Partner account, in the app or on the web, and what is deleted and kept.",
};

const link = "font-semibold text-maroon underline-offset-2 hover:underline";

const DELETED = [
  "Your profile — name, email, phone and saved addresses — is removed.",
  "Vendors: your listing, menu and photos are taken off Bhojpatra.",
  "Referral partners: your referral code stops working.",
  "Your sign-ins and notification tokens are removed.",
];

const KEPT = [
  "Invoices and payment records, with the name on them, are kept as Indian tax law requires.",
  "Upcoming bookings must be completed or cancelled before the account can be deleted.",
];

/**
 * Public account-deletion page — the URL Google Play's Data safety form
 * lists. Explains the in-app path and takes a request from anyone without the
 * app (filed to the admin Inbox through /api/contact).
 */
export default function DeleteAccountPage() {
  return (
    <PublicShell mainClassName="lg:pt-6!">
      <section className="mx-auto max-w-3xl px-4 py-6 sm:px-5 sm:py-10">
        <header className="max-w-2xl">
          <p className="text-caption font-semibold uppercase tracking-wide text-maroon">Your account</p>
          <h1 className="text-app-title mt-2 text-ink">Delete your account</h1>
          <p className="text-subtitle mt-3 text-ink/70">
            For the <strong className="text-ink">Bhojpatra</strong> app (customers), the{" "}
            <strong className="text-ink">Bhojpatra Partner</strong> app (vendors and referral
            partners), and accounts made on www.bhojpatra.co.in.
          </p>
        </header>

        <div className="mt-8 space-y-4 sm:space-y-6">
          <Card padding="lg">
            <h2 className="font-display text-lg font-semibold text-ink sm:text-xl">In the app</h2>
            <p className="text-body mt-3 text-ink/70">
              Open the app and go to{" "}
              <strong className="text-ink">Account → Settings &amp; privacy → Delete my account</strong>,
              then type DELETE to confirm. Your account is deleted straight away.
            </p>
          </Card>

          <Card padding="lg">
            <h2 className="font-display text-lg font-semibold text-ink sm:text-xl">Without the app</h2>
            <p className="text-body mt-3 text-ink/70">
              Send us a request below. We&apos;ll verify it and delete your account within 7 days,
              and email you when it&apos;s done.
            </p>
            <div className="mt-5">
              <DeletionRequestForm />
            </div>
          </Card>

          <Card padding="lg">
            <h2 className="font-display text-lg font-semibold text-ink sm:text-xl">What is deleted, and what is kept</h2>
            <h3 className="mt-4 font-sans text-sm font-semibold text-ink">Deleted</h3>
            <ul className="text-body mt-2 list-disc space-y-1.5 pl-5 text-ink/70 marker:text-maroon">
              {DELETED.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <h3 className="mt-4 font-sans text-sm font-semibold text-ink">Kept</h3>
            <ul className="text-body mt-2 list-disc space-y-1.5 pl-5 text-ink/70 marker:text-maroon">
              {KEPT.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="text-body mt-4 text-ink/70">
              This can&apos;t be undone. See our{" "}
              <Link href="/privacy" className={link}>
                Privacy Policy
              </Link>{" "}
              for more.
            </p>
          </Card>
        </div>
      </section>
    </PublicShell>
  );
}
