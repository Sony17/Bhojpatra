import type { ReactNode } from "react";
import Header, { type NavLink } from "@/components/Header";
import AdFooter from "@/components/AdFooter";
import FloatingChat from "@/components/FloatingChat";
import { cn } from "@/components/ui";

/**
 * One public-app chrome for every non-admin screen: Header (incl. bottom tabs),
 * padded main, Footer, FloatingChat. Home passes `hero` to skip the top pad /
 * page wash so the full-bleed hero can own the first viewport.
 */
export default function PublicShell({
  children,
  hero = false,
  detail = false,
  chat = true,
  footer = true,
  footerNode,
  footerPromo = false,
  navLinks,
  className,
  mainClassName,
}: {
  children: ReactNode;
  /** Full-bleed hero page (home) — no app-page-pad / wash. */
  hero?: boolean;
  /** Detail / AppBar screen — skips mobile top pad so AppBar attaches to top-0. */
  detail?: boolean;
  chat?: boolean;
  footer?: boolean;
  /** Replaces the standard site footer. */
  footerNode?: ReactNode;
  /** Show the footer's tagline strip + app-coming-soon block (home only). */
  footerPromo?: boolean;
  /** Overrides the header's nav links (see Header `links`). */
  navLinks?: NavLink[];
  className?: string;
  mainClassName?: string;
}) {
  return (
    <div className={cn("flex min-h-full flex-1 flex-col w-full min-w-0 max-w-full overflow-x-clip", className)}>
      <Header links={navLinks} />
      {/* `page-enter`: each page softly fades in when you navigate to it
          (opacity only, so fixed bars inside the page never shift). */}
      <main
        className={cn(
          "page-enter app-shell-main flex-1 w-full min-w-0 max-w-full",
          !hero &&
            (detail
              ? "app-page-wash app-detail-page-pad"
              : "app-page-wash app-page-pad"),
          !footer && "app-bottom-safe",
          mainClassName,
        )}
      >
        {children}
      </main>
      {footer && (footerNode ?? <AdFooter tabBarPad promo={footerPromo} />)}
      {chat && <FloatingChat />}
    </div>
  );
}
