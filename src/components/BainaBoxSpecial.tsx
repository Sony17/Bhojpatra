"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui";
import { useLang } from "@/lib/i18n";
import { useHomeContent, isUnoptimized } from "@/lib/homeContent";

/** Where the CTA always points — the Baina Box marketplace, which lists every
 *  sweet house and opens each one's boxes. (It used to point at
 *  `/vendors?q=Baina+Box`; that is where this banner is rendered, so the CTA
 *  linked to the page the visitor was already on and read as a dead button.) */
const BAINA_HREF = "/baina-box";

/**
 * "Baina Box, specially by Bhojpatra" — an elegant signature block for
 * Bhojpatra's own curated Baina Box offering. The copy, image and CTA label
 * live in the shared home content (`bainaBoxSpecial`) and are edited via
 * Admin → Content Control → Home Page → Baina Box by Bhojpatra. The same
 * content renders in two places:
 *
 * - `dashboard` — a full signature card shown to signed-in vendors.
 * - `search`    — a slimmer banner atop a Baina Box catalogue search.
 *
 * Renders nothing when the admin has switched it off.
 */
export default function BainaBoxSpecial({
  variant = "dashboard",
  slim = false,
}: {
  variant?: "dashboard" | "search";
  /** A thin promo strip (~70px) for pages where the listing must start
   *  near the top — the caterer catalogue. */
  slim?: boolean;
}) {
  const { lang, t } = useLang();
  const { bainaBoxSpecial: special } = useHomeContent();
  // The banner also heads the Baina Box marketplace itself. Sending a visitor
  // to the page they are already on is a dead click, so the strip stays there
  // purely as the signature promo and drops its CTA.
  const pathname = usePathname();
  const showCta = pathname !== BAINA_HREF;

  if (!special.enabled) return null;

  const heading = lang === "hi" ? special.headingHi : special.heading;
  const body = lang === "hi" ? special.bodyHi : special.body;
  const cta = lang === "hi" ? special.ctaHi : special.cta;
  const isSearch = variant === "search";

  if (isSearch && slim) {
    // The Baina page's own banner, reused on the caterer catalogue.
    // Desktop: the full-bleed band that runs up under the floating header
    // (filling the page's header spacer) with the box art faded in from the
    // right. Phones / tablets: the Baina page's rounded promo card.
    return (
      <>
        <section
          aria-label={heading}
          className="relative isolate hidden overflow-hidden bg-white lg:block lg:-mt-[calc(7.5rem+var(--safe-top,0px))] lg:left-1/2 lg:w-screen lg:-translate-x-1/2"
        >
          <div aria-hidden="true" className="absolute inset-0 -z-20 bg-cream/25" />
          <div
            aria-hidden="true"
            className="absolute inset-y-0 right-0 -z-10 aspect-[639/233] overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_30%)]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/baina-banner.png"
              alt=""
              className="absolute right-0 top-0 h-full w-auto max-w-none"
            />
          </div>
          <div className="relative mx-auto flex max-w-7xl items-end gap-8 px-5 pb-5 pt-[calc(6.25rem+var(--safe-top,0px))]">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-maroon">
                {t("Specially by Bhojpatra", "भोजपत्र की खास पेशकश")}
              </p>
              <h2 className="font-display mt-1 text-[2rem] leading-[1.1] text-maroon">
                {heading}
              </h2>
            </div>
            {showCta ? (
              <Button href={BAINA_HREF} size="sm" className="btn-sheen mb-0.5 shrink-0">
                {cta}
              </Button>
            ) : (
              <p className="font-script text-base text-ink-soft">{body}</p>
            )}
          </div>
        </section>

        <section
          aria-label={heading}
          className="relative h-[104px] overflow-hidden rounded-[14px] bg-cream/30 lg:hidden"
        >
          {/* Masked (not overlaid) so the photo fades into the wash behind
              it — no seam where the image starts. */}
          <div className="absolute inset-y-0 right-0 w-[62%] [mask-image:linear-gradient(90deg,transparent_0%,#000_45%)]">
            <Image
              src="/baina/signature-box.jpg"
              alt=""
              fill
              sizes="62vw"
              className="object-cover"
            />
          </div>
          <div className="relative flex h-full max-w-[60%] flex-col items-start justify-center gap-2 px-3.5">
            <p className="font-display text-[18px] leading-[1.15] text-maroon">{heading}</p>
            {showCta ? (
              <a
                href={BAINA_HREF}
                className="inline-block rounded-[7px] bg-maroon px-2.5 py-1.5 text-[11px] font-bold text-white"
              >
                {cta}
              </a>
            ) : (
              <p className="font-script text-sm text-ink-soft">{body}</p>
            )}
          </div>
        </section>
      </>
    );
  }

  if (isSearch) {
    // Short 50/50 promo strip, ~20% of the viewport tall on every device:
    // the poster fills the left half (cover-cropped to the strip height),
    // the right half carries only the signature heading and the CTA — or, on
    // the marketplace the CTA leads to, the signature line in its place.
    return (
      <section
        className="overflow-hidden rounded-card border border-cream-3 bg-cream/40 shadow-card ring-1 ring-cream"
        aria-label={heading}
      >
        <div className="grid h-[20vh] max-h-[180px] min-h-[130px] grid-cols-[4fr_5fr] sm:grid-cols-2">
          <div className="relative h-full w-full overflow-hidden bg-cream-2">
            {special.image ? (
              <Image
                src={special.image}
                alt={heading}
                fill
                sizes="50vw"
                className="object-cover"
                unoptimized={isUnoptimized(special.image)}
              />
            ) : null}
          </div>
          <div className="flex min-w-0 flex-col items-start justify-center gap-3 p-4 sm:p-6">
            <h3 className="font-display text-base leading-tight text-ink sm:text-xl">
              {heading}
            </h3>
            {/* max-w-full + wrap: the admin-editable CTA label must never
                spill out of this narrow column on phones. */}
            {showCta ? (
              <Button
                href={BAINA_HREF}
                variant="secondary"
                size="sm"
                className="btn-sheen max-w-full !whitespace-normal text-center"
              >
                {cta}
              </Button>
            ) : (
              <p className="font-script text-sm text-ink-soft sm:text-base">
                {body}
              </p>
            )}
          </div>
        </div>
      </section>
    );
  }

  // Dashboard card — the full signature block with eyebrow, body copy and CTA.
  const copy = (
    <div className="flex min-w-0 flex-col justify-center p-6 sm:p-9">
      {/* Signature line — a thin maroon rule + refined label, in place of a
          loud badge. */}
      <p className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-maroon">
        <span aria-hidden="true" className="h-px w-7 bg-maroon" />
        {t("Specially by Bhojpatra", "भोजपत्र की खास पेशकश")}
      </p>
      <h3 className="mt-3 font-display text-3xl leading-tight text-ink sm:text-[2rem]">
        {heading}
      </h3>
      <p className="mt-3 max-w-md font-script text-xl text-ink-soft">{body}</p>
      {showCta && (
        <div>
          <Button href={BAINA_HREF} variant="secondary" className="btn-sheen mt-6">
            {cta}
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <section
      className="overflow-hidden rounded-card border border-cream-3 bg-cream/40 shadow-card ring-1 ring-cream"
      aria-label={heading}
    >
      <div className="grid sm:min-h-[340px] sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        {/* Image — the dashboard card lets the poster fill whatever height the
            copy column sets. */}
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-cream-2 sm:aspect-auto">
          {special.image ? (
            <Image
              src={special.image}
              alt={heading}
              fill
              sizes="(min-width: 640px) 50vw, 100vw"
              // Posters carry the Bhojpatra mark near the top — keep it in frame
              // when the wide desktop column crops the height.
              className="object-cover object-[50%_20%]"
              unoptimized={isUnoptimized(special.image)}
            />
          ) : null}
        </div>

        {copy}
      </div>
    </section>
  );
}
