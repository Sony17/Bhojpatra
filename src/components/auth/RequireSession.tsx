"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  ACCOUNT_LABEL,
  DASHBOARD_PATH,
  logout,
  useSessionStatus,
  type AccountType,
} from "@/lib/session";
import { useLang } from "@/lib/i18n";
import { Button, Card } from "@/components/ui";

/** What each role's dashboard is called in the wrong-role notice. */
const AREA_LABEL: Record<AccountType, { en: string; hi: string }> = {
  customer: { en: "This page is for customers.", hi: "यह पेज ग्राहकों के लिए है।" },
  vendor: { en: "This dashboard is for vendors.", hi: "यह डैशबोर्ड वेंडरों के लिए है।" },
  partner: { en: "This dashboard is for partners.", hi: "यह डैशबोर्ड पार्टनरों के लिए है।" },
};

/** Signed in, but as a different role than this page serves — say so plainly
 *  instead of silently bouncing, and offer their own dashboard or sign-out. */
function WrongRole({ need, have }: { need: AccountType; have: AccountType }) {
  const { lang, t } = useLang();
  const [signingOut, setSigningOut] = useState(false);
  const haveLabel = ACCOUNT_LABEL[have][lang === "hi" ? "hi" : "en"].toLowerCase();
  const article = /^[aeiou]/i.test(haveLabel) ? "an" : "a";
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 py-10">
      <Card padding="lg" className="w-full max-w-md text-center">
        <h1 className="font-sans text-lg font-semibold text-ink">
          {t(AREA_LABEL[need].en, AREA_LABEL[need].hi)}
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          {t(
            `You're signed in as ${article} ${haveLabel}.`,
            `आप ${ACCOUNT_LABEL[have].hi} के रूप में साइन इन हैं।`,
          )}
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button href={DASHBOARD_PATH[have]}>
            {t("Go to my dashboard", "मेरे डैशबोर्ड पर जाएँ")}
          </Button>
          <Button
            variant="secondary"
            loading={signingOut}
            onClick={async () => {
              setSigningOut(true);
              await logout();
              // Hard navigation — the router cache may hold signed-in pages.
              window.location.assign("/login");
            }}
          >
            {t("Sign out", "साइन आउट")}
          </Button>
        </div>
      </Card>
    </div>
  );
}

/**
 * Client-side guard for the customer/vendor/partner dashboards. Mirrors the
 * admin gate in `AdminShell`: while the session is still loading (`undefined`)
 * we render a neutral placeholder; a signed-out visitor (`null`) is bounced to
 * /login. One email holds exactly one role, so a signed-in user who isn't the
 * required `role` sees a notice naming both roles, with links to their own
 * dashboard and to sign out (no silent redirect). Omit `role`
 * to allow any signed-in account (e.g. the shared /account pages).
 *
 * The session is read from the real signed-cookie backend (via
 * `/api/auth/session`), so this reflects the authoritative server session; it's
 * still a client-side redirect for UX, paired with the middleware guard.
 */
export default function RequireSession({
  role,
  children,
}: {
  role?: AccountType;
  children: ReactNode;
}) {
  const router = useRouter();
  const session = useSessionStatus();
  const allowed =
    session != null && (role === undefined || session.type === role);

  useEffect(() => {
    if (session === undefined) return; // still loading — wait
    if (session === null) {
      router.replace("/login"); // signed out
      return;
    }
    // Signed in as a different role: no redirect — the WrongRole notice below
    // explains it and links to their own dashboard.
  }, [session, router]);

  if (session && role !== undefined && session.type !== role) {
    return <WrongRole need={role} have={session.type} />;
  }

  // While loading, or redirecting the wrong/anonymous visitor, render nothing
  // to avoid flashing dashboard content they shouldn't see.
  if (!allowed) {
    return <div className="min-h-[60vh]" />;
  }

  return <>{children}</>;
}
