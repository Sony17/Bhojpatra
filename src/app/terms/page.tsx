import type { Metadata } from "next";
import Link from "next/link";
import PublicShell from "@/components/app/PublicShell";
import SitePageView from "@/components/SitePageView";

export const metadata: Metadata = {
  title: "Terms & Privacy",
  description:
    "Bhojpatra's terms of use and privacy policy.",
};

export default function TermsPage() {
  return (
    <PublicShell mainClassName="lg:pt-6!">
      <SitePageView slug="terms" hideBar />
      {/* The full privacy policy (apps, push tokens, DPDP rights) lives on its
          own page; the CMS "Privacy Policy" card above is the short version. */}
      <p id="privacy" className="text-body mx-auto max-w-3xl px-4 pb-10 text-ink/70 sm:px-5">
        Read our full{" "}
        <Link href="/privacy" className="font-semibold text-maroon underline-offset-2 hover:underline">
          Privacy Policy
        </Link>
        , covering the website and the Bhojpatra and Bhojpatra Partner apps.
      </p>
    </PublicShell>
  );
}
