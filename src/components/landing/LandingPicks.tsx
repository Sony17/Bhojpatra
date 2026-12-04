"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useHomeContent } from "@/lib/homeContent";
import { SectionTitle, cardBase } from "@/components/landing/LandingParts";

/**
 * "Popular picks" rows for the Baina & Gifts and Venues landing pages, built
 * from data the app already serves (the admin-set Baina Box price, the live
 * approved venues list) so nothing here is made up.
 */

type Pick = { id: string; title: string; meta?: string; image: string; href: string; unoptimized?: boolean };

function PickRow({ title, picks }: { title: string; picks: Pick[] }) {
  if (picks.length === 0) return null;
  return (
    <section className="pt-7 sm:pt-11">
      <SectionTitle>{title}</SectionTitle>
      <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-4 md:gap-[18px] md:overflow-visible md:px-0 md:pb-0">
        {picks.map((p) => (
          <Link
            key={p.id}
            href={p.href}
            className={`focus-ring group flex w-[62%] shrink-0 snap-start flex-col overflow-hidden md:w-auto ${cardBase}`}
          >
            <span className="relative block aspect-[4/3] w-full overflow-hidden bg-cream/40">
              <Image
                src={p.image}
                alt={p.title}
                fill
                sizes="(min-width: 768px) 280px, 62vw"
                unoptimized={p.unoptimized}
                className="object-cover transition duration-300 group-hover:scale-[1.03]"
              />
            </span>
            <span className="flex flex-1 flex-col gap-0.5 px-3 py-2.5 md:px-4 md:py-3">
              <span className="line-clamp-2 text-[14px] font-semibold leading-snug text-ink md:text-[15px]">{p.title}</span>
              {p.meta && <span className="text-[12.5px] text-maroon md:text-[13px]">{p.meta}</span>}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/** Four Baina & gift picks; the signature box carries the admin-set price. */
export function BainaPicks() {
  const { services } = useHomeContent();
  const boxPrice = services.bainaBox?.priceFrom?.trim();
  const picks: Pick[] = [
    {
      id: "signature",
      title: "Bhojpatra Signature Baina Box",
      meta: boxPrice ? `From ${boxPrice.replace(/^from\s+/i, "")}` : "Multi-brand sweet box",
      image: "/baina/signature-box.jpg",
      href: "/baina-box",
    },
    { id: "sweet-boxes", title: "Sweet Boxes", meta: "From listed sweet houses", image: "/baina/cat-sweet-boxes.jpg", href: "/baina-box" },
    { id: "hampers", title: "Gift Hampers", meta: "Weddings & festivals", image: "/baina/cat-hampers.jpg", href: "/baina-box" },
    { id: "bulk", title: "Bulk & Corporate Gifting", meta: "Ask for a quote", image: "/baina/cat-corporate.jpg", href: "/contact?topic=baina" },
  ];
  return <PickRow title="Popular Picks" picks={picks} />;
}

type ApiVenue = { id: string; name: string; type?: string; location?: string; capacity?: string; priceFrom?: string; image?: string };

/**
 * Up to four live, approved venues from /api/venues, then a "see all" card so
 * the row never ends on a lone tile. Renders nothing until the list loads.
 */
export function VenuePicks() {
  const [venues, setVenues] = useState<ApiVenue[] | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/venues")
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { venues?: ApiVenue[] } | null) => {
        if (alive) setVenues(j?.venues ?? []);
      })
      .catch(() => alive && setVenues([]));
    return () => {
      alive = false;
    };
  }, []);
  if (!venues || venues.length === 0) return null;

  const picks: Pick[] = venues
    .filter((v) => v.image)
    .slice(0, 3)
    .map((v) => ({
      id: v.id,
      title: v.name,
      meta: [v.type, v.location, v.priceFrom && `From ${v.priceFrom}`].filter(Boolean).join(" · "),
      image: v.image as string,
      href: `/venues/${v.id}`,
      unoptimized: v.image?.startsWith("/api/"),
    }));
  picks.push({
    id: "all",
    title: "See all venues",
    meta: "Banquet halls, lawns & resorts",
    image: "/landing/ven_ty2.jpg",
    href: "/venues",
  });
  return <PickRow title="Venues on Bhojpatra" picks={picks} />;
}

