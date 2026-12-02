"use client";

import type { MouseEvent } from "react";
import { useLang } from "@/lib/i18n";
import { useWishlist, type WishlistKind } from "@/lib/wishlist";
import { cn } from "./cn";

/**
 * Heart toggle that saves a caterer or venue to the device wishlist. Sits on
 * card photos (`tone="photo"`) or on light surfaces (`tone="light"`).
 */
export default function WishlistButton({
  kind,
  id,
  name,
  href,
  image,
  subtitle,
  tone = "photo",
  size = "md",
  className,
}: {
  kind: WishlistKind;
  id: string;
  name: string;
  href: string;
  image?: string;
  subtitle?: string;
  tone?: "photo" | "light";
  size?: "sm" | "md";
  className?: string;
}) {
  const { t } = useLang();
  const { has, toggle } = useWishlist();
  const saved = has(kind, id);

  function onClick(e: MouseEvent<HTMLButtonElement>) {
    // Cards are links underneath — saving must not open the listing.
    e.preventDefault();
    e.stopPropagation();
    toggle({ kind, id, name, href, image, subtitle });
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      aria-label={
        saved
          ? t(`Remove ${name} from wishlist`, `${name} को विशलिस्ट से हटाएँ`)
          : t(`Save ${name} to wishlist`, `${name} को विशलिस्ट में जोड़ें`)
      }
      className={cn(
        "pointer-events-auto z-10 flex shrink-0 items-center justify-center rounded-full shadow-sm transition-[transform,background-color,color] duration-200 active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon",
        size === "sm" ? "h-7 w-7" : "h-8 w-8",
        saved
          ? "bg-maroon text-white"
          : tone === "photo"
            ? "bg-white/95 text-maroon hover:bg-white"
            : "border border-maroon/20 bg-white text-maroon hover:bg-cream/40",
        className,
      )}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"}
        fill={saved ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 20.5s-7.5-4.6-9.2-9.4C1.6 7.6 3.9 4.5 7.2 4.5c2 0 3.6 1.1 4.8 2.8 1.2-1.7 2.8-2.8 4.8-2.8 3.3 0 5.6 3.1 4.4 6.6-1.7 4.8-9.2 9.4-9.2 9.4Z" />
      </svg>
    </button>
  );
}
