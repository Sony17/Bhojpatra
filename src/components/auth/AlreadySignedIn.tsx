"use client";

import { useEffect } from "react";
import { useLang } from "@/lib/i18n";
import { Spinner } from "@/components/ui";

/**
 * Rendered by /login when the server already sees a live session: forwards the
 * visitor to `to` (their role's dashboard, or a safe `?next=` path). A hard
 * navigation, not router.replace — the client router cache can hold a stale
 * signed-out redirect for gated pages (see AuthForm). The link is a fallback
 * for the instant before the navigation lands.
 */
export default function AlreadySignedIn({ to }: { to: string }) {
  const { t } = useLang();

  useEffect(() => {
    window.location.assign(to);
  }, [to]);

  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center" role="status">
      <Spinner />
      <p className="text-sm text-ink">
        {t(
          "You're already signed in — taking you to your dashboard…",
          "आप पहले से साइन इन हैं — आपको डैशबोर्ड पर ले जा रहे हैं…",
        )}
      </p>
      <a href={to} className="text-sm font-semibold text-maroon underline underline-offset-2">
        {t("Go now", "अभी जाएँ")}
      </a>
    </div>
  );
}
