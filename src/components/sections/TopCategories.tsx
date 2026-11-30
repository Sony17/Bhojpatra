"use client";

import Image from "next/image";
import Link from "next/link";
import SectionIntro from "@/components/SectionIntro";
import { Button } from "@/components/ui";
import { useLang } from "@/lib/i18n";
import { useHomeContent, isUnoptimized } from "@/lib/homeContent";
import TileRow, { TileIntro, brandFlavour } from "@/components/sections/TileRow";
import { serviceCategoryHref } from "@/lib/homeLinks";

/**
 * Category rail under "Single stall, one Bhojpatra Experience…" —
 * large occasion-style portrait tiles in a continuous right→left marquee.
 */
/** `tiles`: wide photo tiles with View all in the row. `title` replaces the
 * stored heading and drops the eyebrow and subtitle (used by /home-recreate). */
export default function TopCategories({
  tiles = false,
  title,
}: {
  tiles?: boolean;
  title?: { en: string; hi: string };
}) {
  const { lang, t } = useLang();
  const { services } = useHomeContent();

  const showPrices = services.showPrices;
  const serviceCards = services.categories.map((c) => ({
    id: c.id,
    name: lang === "hi" ? c.nameHi : c.name,
    image: c.image,
    href: serviceCategoryHref(c.id, c.name),
    priceFrom: c.priceFrom ?? "",
  }));
  const bainaCard = {
    id: services.bainaBox.id,
    name: lang === "hi" ? services.bainaBox.nameHi : services.bainaBox.name,
    image: services.bainaBox.image,
    href: "/vendors?q=Baina+Box",
    priceFrom: services.bainaBox.priceFrom ?? "",
  };
  const mid = Math.floor(serviceCards.length / 2);
  const cards = [
    ...serviceCards.slice(0, mid),
    bainaCard,
    ...serviceCards.slice(mid),
  ];

  return (
    <section
      id="services"
      className="relative mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16"
    >
      {tiles ? (
        <TileIntro
          eyebrow={t("Explore top brands", "टॉप ब्रांड देखें")}
          viewAll={{ href: "/categories", label: t("More", "और देखें") }}
          title={title ? (lang === "hi" ? title.hi : title.en) : lang === "hi" ? services.headingHi : services.heading}
        />
      ) : (
        <SectionIntro
          eyebrow={title ? undefined : t("What's on your mind?", "क्या मन है?")}
          title={
            title ? (
              // Kept on one line: centred on the section and sized to the screen.
              <span className="relative left-1/2 inline-block -translate-x-1/2 whitespace-nowrap text-[clamp(1.05rem,4.6vw,2.6rem)]">
                {lang === "hi" ? title.hi : title.en}
              </span>
            ) : lang === "hi" ? (
              services.headingHi
            ) : (
              services.heading
            )
          }
          subtitle={title ? undefined : lang === "hi" ? services.subtitleHi : services.subtitle}
        />
      )}

      {tiles ? (
        <TileRow
          variant="caption"
          tiles={cards.map((c) => {
            // Icon and flavour line come from the English name; Hindi keeps the icon.
            const en = c.id === services.bainaBox.id ? services.bainaBox.name : services.categories.find((x) => x.id === c.id)?.name ?? c.name;
            const f = brandFlavour(en);
            const price = showPrices && c.priceFrom ? (lang === "hi" ? `${c.priceFrom} से` : `From ${c.priceFrom}`) : undefined;
            return { ...c, icon: f.icon, sub: (lang === "hi" ? undefined : f.sub) ?? price };
          })}
          viewAll={{ href: "/categories", lead: t("View All", "सभी"), label: t("Brands", "ब्रांड") }}
        />
      ) : (
        <>
      <div className="marquee-pause relative -mx-5 mt-8 overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_6%,#000_94%,transparent)] sm:-mx-8 sm:mt-10">
        <div className="animate-marquee flex w-max gap-3 px-5 py-1 motion-reduce:!animate-none sm:gap-4 sm:px-8">
          {[0, 1].map((copy) =>
            cards.map((card) => {
              // A category the admin added without artwork yet: render the tile
              // on a flat maroon ground instead of handing <Image> a blank src.
              const hasImage = Boolean(card.image);
              return (
                <Link
                  key={`${card.id}-${copy}`}
                  href={card.href}
                  aria-label={copy === 0 ? card.name : undefined}
                  aria-hidden={copy === 1 || undefined}
                  tabIndex={copy === 1 ? -1 : undefined}
                  className="group relative w-[9.5rem] shrink-0 overflow-hidden border border-cream shadow-pop transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.98] sm:w-[11rem]"
                >
                  <span
                    className={`relative block aspect-[3/4] w-full ${hasImage ? "bg-cream" : "bg-maroon"}`}
                  >
                    {hasImage ? (
                      <>
                        <Image
                          src={card.image}
                          alt={copy === 0 ? card.name : ""}
                          fill
                          sizes="176px"
                          className="object-cover transition-transform duration-200 ease-out group-hover:scale-[1.03]"
                          unoptimized={isUnoptimized(card.image)}
                        />
                        <span
                          aria-hidden
                          className="absolute inset-0 bg-black/45"
                        />
                        <span className="media-veil absolute inset-0" />
                      </>
                    ) : null}
                    <span className="absolute inset-x-0 bottom-0 px-3 pb-3.5">
                      <span className="block font-sans text-[14px] font-bold leading-tight text-cream sm:text-[15px]">
                        {card.name}
                      </span>
                      {showPrices && card.priceFrom ? (
                        <span className="mt-1 block text-[11px] font-medium text-cream/85">
                          {lang === "hi"
                            ? `${card.priceFrom} से`
                            : `From ${card.priceFrom}`}
                        </span>
                      ) : (
                        <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-maroon shadow-sm">
                          {t("Explore", "देखें")}
                          <span aria-hidden>→</span>
                        </span>
                      )}
                    </span>
                  </span>
                </Link>
              );
            }),
          )}
        </div>
      </div>

      <div className="mt-8 flex justify-center sm:mt-10">
        <Button
          href="/categories"
          variant="secondary"
          rightIcon={<span aria-hidden>→</span>}
        >
          {lang === "hi" ? services.ctaHi : services.cta}
        </Button>
      </div>
        </>
      )}
    </section>
  );
}
