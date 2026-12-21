"use client";

import { useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import type { PublicVendorProfile } from "@/lib/vendorMenus";
import { useLang } from "@/lib/i18n";
import { AppBar, WishlistButton } from "@/components/ui";
import BainaBoxOrderPanel from "@/components/vendors/BainaBoxOrderPanel";
import { bainaProductsFromVendorBoxes } from "@/lib/bainaBoxData";
import { photoNeedsUnoptimized } from "@/lib/photoLinks";
import { ratingBadgeClass } from "@/components/reviews/reviewDisplay";

/** A sweet house's Baina Box listing only: a compact header (logo, name,
 *  rating) over the per-box order panel. The full profile stays one tap away. */
export default function VendorBainaListing({ profile }: { profile: PublicVendorProfile }) {
  const { t } = useLang();
  const products = useMemo(() => bainaProductsFromVendorBoxes(profile.bainaBoxes), [profile.bainaBoxes]);
  const place = [profile.city, profile.state].filter(Boolean).join(", ");
  const rating = profile.googleRating;

  return (
    <section className="app-bottom-safe mx-auto max-w-5xl sm:px-5 sm:py-8">
      <AppBar title={profile.business} subtitle={t("Baina Boxes", "बैना बॉक्स")} backHref="/baina-box" className="mb-2 sm:rounded-b-hero" />

      <div className="px-4 sm:px-0">
        <div className="flex items-center gap-3 rounded-2xl border border-cream bg-white p-3 sm:p-4">
          <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-cream/30 sm:h-20 sm:w-24">
            {profile.image && (
              <Image
                src={profile.image}
                alt={profile.business}
                fill
                sizes="96px"
                className="object-contain p-1"
                unoptimized={photoNeedsUnoptimized(profile.image)}
              />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-base font-bold leading-tight text-ink sm:text-xl">{profile.business}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink sm:text-sm">
              {rating ? (
                <span className={`rounded-[5px] px-1.5 py-0.5 font-bold ${ratingBadgeClass(rating)}`}>{rating} ★</span>
              ) : null}
              {place}
            </p>
            {profile.verified && (
              <p className="mt-1 text-[11px] font-bold text-maroon sm:text-xs">
                ✓ {t("Verified · Bulk orders", "वेरिफाइड · बल्क ऑर्डर")}
              </p>
            )}
          </div>
          <WishlistButton
            kind="vendor"
            id={profile.id}
            name={profile.business}
            href={`/vendors/${profile.id}/baina`}
            image={profile.image}
            subtitle={place}
            tone="light"
            size="sm"
            className="shrink-0 self-start"
          />
        </div>

        {products.length > 0 ? (
          <BainaBoxOrderPanel
            data={{
              vendorId: profile.id,
              name: profile.business,
              location: profile.city,
              products,
              ...(profile.seller ? { seller: profile.seller } : {}),
            }}
            heading={t("Baina Boxes", "बैना बॉक्स")}
            compact
          />
        ) : (
          <p className="mt-6 rounded-2xl border border-cream bg-cream/20 px-4 py-6 text-center text-sm text-ink">
            {t("This sweet house hasn't listed its Baina Boxes yet.", "इस मिठाई घर ने अभी अपने बैना बॉक्स लिस्ट नहीं किए हैं।")}
          </p>
        )}

        <p className="mt-8 text-center text-sm">
          <Link href={`/vendors/${profile.id}`} className="font-semibold text-maroon underline underline-offset-2">
            {t("View full profile", "पूरी प्रोफ़ाइल देखें")}
          </Link>
        </p>
      </div>
    </section>
  );
}
