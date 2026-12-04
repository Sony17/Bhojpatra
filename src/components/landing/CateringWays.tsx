"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ArrowRight } from "@/components/icons";
import { Icon } from "@/components/landing/LandingParts";
import { CuratedEnquiryPopup } from "@/components/sections/CuratedEnquiry";
import { StallIcon, ClocheIcon, CrownIcon } from "@/components/sections/CateringOptions";

/**
 * /catering "Choose how you feast" — the three ways to book food with
 * Bhojpatra, same concept and copy as the home page's CateringOptions:
 * Single Brand Food Stall (/book/stall), Multi-Brand Feast Booking (/book) and
 * Bhojpatra Special (the full request form, CuratedEnquiryPopup).
 * One swipe row on phones, three columns on desktop.
 */
const WAYS: {
  key: string;
  img: string;
  icon: ReactNode;
  title: string;
  text: string;
  points: string[];
  cta: string;
  href?: string;
  primary?: boolean;
}[] = [
  {
    key: "stall",
    img: "/gallery/event-2.jpg",
    icon: <StallIcon />,
    title: "Single Brand Food Stall",
    text: "A signature food experience with one curated brand.",
    points: ["One verified food brand you love", "Their stall & menu, priced per plate", "Book online in minutes"],
    cta: "Book a Stall",
    href: "/book/stall",
  },
  {
    key: "multi",
    img: "/gallery/event-1.jpg",
    icon: <ClocheIcon />,
    title: "Multi-Brand Feast Booking",
    text: "Many cuisines and live stalls in one diverse feast.",
    points: ["Mix cuisines from several brands", "Add live food stalls & counters", "One order, one payment — we coordinate"],
    cta: "Plan Your Feast",
    href: "/book",
    primary: true,
  },
  {
    key: "special",
    img: "/gallery/event-5.jpg",
    icon: <CrownIcon />,
    title: "Bhojpatra Special",
    text: "Curated catering for weddings and large celebrations.",
    points: ["Planned with a Bhojpatra expert", "Tailored to your guests & budget", "Custom quote, menu & service"],
    cta: "Get a Custom Plan",
  },
];

export default function CateringWays() {
  const [special, setSpecial] = useState(false);

  return (
    <>
      <div className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 pt-0.5 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-5 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
        {WAYS.map((w) => {
          const btn = `focus-ring mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-[13.5px] font-bold transition ${
            w.primary ? "bg-maroon text-white shadow-card hover:-translate-y-px" : "border border-maroon text-maroon hover:bg-maroon hover:text-white"
          }`;
          const label = (
            <>
              {w.cta} <ArrowRight className="h-4 w-4" />
            </>
          );
          return (
            <article
              key={w.key}
              className={`flex w-[80%] max-w-[330px] shrink-0 snap-start flex-col overflow-hidden rounded-[18px] bg-white shadow-card ring-1 lg:w-auto lg:max-w-none ${
                w.primary ? "ring-maroon/40" : "ring-cream"
              }`}
            >
              <div className="relative aspect-[16/8] w-full">
                <Image src={w.img} alt="" fill quality={90} sizes="(min-width:1024px) 400px, 80vw" className="object-cover" />
                <span className="absolute -bottom-5 left-3.5 flex h-11 w-11 items-center justify-center rounded-full bg-white text-maroon shadow-card [&_svg]:h-6 [&_svg]:w-6">
                  {w.icon}
                </span>
              </div>
              <div className="flex flex-1 flex-col px-3.5 pb-3.5 pt-7">
                <h3 className="font-sans text-[16px] font-bold leading-tight text-maroon lg:text-[18px]">{w.title}</h3>
                <p className="mt-1 text-[12.5px] leading-snug lg:text-[13.5px]">{w.text}</p>
                <ul className="mt-2 flex-1 space-y-1 text-[12px] leading-snug lg:text-[13px]">
                  {w.points.map((p) => (
                    <li key={p} className="flex gap-1.5">
                      <Icon name="check" className="mt-px h-3.5 w-3.5 shrink-0 text-maroon" />
                      {p}
                    </li>
                  ))}
                </ul>
                {w.href ? (
                  <Link href={w.href} className={btn}>
                    {label}
                  </Link>
                ) : (
                  <button type="button" onClick={() => setSpecial(true)} className={btn}>
                    {label}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
      <CuratedEnquiryPopup open={special} onClose={() => setSpecial(false)} />
    </>
  );
}

/** A button that opens the Bhojpatra Special request form (hero + closing banner). */
export function SpecialButton({ className, children }: { className: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      <CuratedEnquiryPopup open={open} onClose={() => setOpen(false)} />
    </>
  );
}
