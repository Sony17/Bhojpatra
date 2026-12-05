"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { logout } from "@/lib/session";
import { useLang } from "@/lib/i18n";
import { cn } from "@/components/ui";

/** The account sub-sections, in the order the profile menu lists them. */
const NAV: { href: string; en: string; hi: string }[] = [
  { href: "/account/profile", en: "My Profile", hi: "मेरी प्रोफ़ाइल" },
  { href: "/account/settings", en: "Settings", hi: "सेटिंग्स" },
  { href: "/account/password", en: "Change Password", hi: "पासवर्ड बदलें" },
];

/**
 * Shared frame for every `/account/*` page: the "My Account" heading and the
 * section nav. The nav is a single horizontal scroll row on mobile (matching the
 * app-wide pattern) and wraps on desktop. Each page renders only its own body.
 */
export default function AccountShell({ children }: { children: ReactNode }) {
  const { t } = useLang();
  const pathname = usePathname();
  const items = NAV;
  const [leaving, setLeaving] = useState(false);

  // Phones have no header profile menu, so Log out lives here too.
  async function handleLogout() {
    setLeaving(true);
    await logout();
    // Full load (not router.push) so no cached signed-in page is replayed.
    window.location.assign("/");
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-5 sm:py-12">
      {/* Same header treatment as My Bookings: an eyebrow + an Open Sans title,
          inset from the screen edge on phones. */}
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-maroon">
        {t("Your account", "आपका अकाउंट")}
      </p>
      <h1 className="mt-1.5 font-sans text-2xl font-bold tracking-tight text-ink sm:text-3xl">
        {t("My Account", "मेरा अकाउंट")}
      </h1>

      <nav
        aria-label={t("Account sections", "अकाउंट सेक्शन")}
        className="mt-5 flex flex-wrap items-center gap-2"
      >
        {items.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors",
                active
                  ? "bg-maroon text-cream"
                  : "border border-maroon/30 text-ink hover:bg-maroon/5",
              )}
            >
              {t(item.en, item.hi)}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={handleLogout}
          disabled={leaving}
          className="shrink-0 rounded-full border border-maroon px-4 py-2 text-sm font-semibold text-maroon transition-colors hover:bg-maroon/5 disabled:opacity-50 sm:ml-auto"
        >
          {leaving ? t("Logging out…", "लॉग आउट हो रहा है…") : t("Log out", "लॉग आउट")}
        </button>
      </nav>

      <div className="mt-6">{children}</div>
    </div>
  );
}
