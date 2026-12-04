import BhojpatraWorld from "@/components/landing/BhojpatraWorld";
import Image from "next/image";
import Link from "next/link";
import { Icon, cardBase, type FeatureIcon } from "@/components/landing/LandingParts";
import LandingFinder from "@/components/landing/LandingFinder";
import {
  BandStrip,
  ClosingBanner,
  EnquireSection,
  FeaturePanel,
  IconGrid,
  Panel,
  PhotoTile,
  RedBand,
  ServiceCards,
  ServiceHero,
  WhyHow,
} from "@/components/landing/LandingKit";
import { cities } from "@/lib/data";
import type { VenueRecord } from "@/lib/venues";

/**
 * /event-venues — the venue landing page, built to the /catering pattern:
 * hero, venue finder (opens /venues already filtered), venue types,
 * occasions + what to check, guest-count bands + venue-with-food panel, a red
 * band of live approved venues, budget + catering filters, why/how, call-back
 * form and closing banner. Every tile deep-links into a real /venues filter.
 */

const ux = (id: string, w = 900) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=75`;
const FIND = "/venues";
const HELP = "#enquire";
const typeHref = (t: string) => `/venues?type=${encodeURIComponent(t)}`;

const TYPES = [
  { title: "Banquet Halls", text: "Indoor halls with seating, stage and AC for any season.", image: ux("photo-1519167758481-83f550bb49b3"), href: typeHref("Banquet Hall") },
  { title: "Open Lawns", text: "Open-air gardens for big weddings and evening functions.", image: ux("photo-1469371670807-013ccf25f16a"), href: typeHref("Open Lawn") },
  { title: "Resorts", text: "Stay, celebrate and dine in one place over a few days.", image: ux("photo-1571896349842-33c89424de2d"), href: typeHref("Resort") },
  { title: "Hotels", text: "Ballrooms and party halls with in-house service.", image: ux("photo-1517248135467-4c7edcad34c4"), href: typeHref("Hotel") },
  { title: "Convention Centres", text: "Large halls for conferences, expos and big receptions.", image: ux("photo-1505373877841-8d25f7d46678"), href: typeHref("Convention Center") },
  { title: "Farmhouses", text: "Private grounds for relaxed, intimate gatherings.", image: ux("photo-1464366400600-7168b8af9bc3"), href: typeHref("Farmhouse") },
];

const OCCASIONS: [string, string][] = [
  ["Wedding", "/landing/venue/hero.jpg"],
  ["Sangeet", "/landing/venue/lantern.jpg"],
  ["Reception", ux("photo-1519225421980-715cb0215aed", 500)],
  ["Engagement", ux("photo-1519671482749-fd09be7ccebf", 500)],
  ["Birthday", ux("photo-1530103862676-de8c9debad1d", 500)],
  ["Anniversary", ux("photo-1511795409834-ef04bbd61622", 500)],
  ["Corporate", ux("photo-1505373877841-8d25f7d46678", 500)],
  ["Pool Party", ux("photo-1542314831-068cd1dbfeeb", 500)],
  ["Get-together", ux("photo-1522413452208-996ff3f3e740", 500)],
];

const CHECKS: { t: string; i: FeatureIcon }[] = [
  { t: "Guest Capacity", i: "users" },
  { t: "Open Dates", i: "calendar" },
  { t: "Price per Space", i: "rupee" },
  { t: "Catering Rules", i: "utensils" },
  { t: "Location & Access", i: "pin" },
  { t: "Decor Allowed", i: "heart" },
  { t: "Indoor or Outdoor", i: "building" },
  { t: "Site Visit", i: "shield" },
];

const GUESTS = [
  { t: "Up to 100", d: "Intimate functions & family events", v: "0-100" },
  { t: "100 – 500", d: "Most weddings & receptions", v: "100-500" },
  { t: "500 – 1,000", d: "Big weddings & corporate galas", v: "500-1000" },
  { t: "1,000+", d: "Grand weddings & conventions", v: "1000+" },
];

const BUDGETS = [
  { t: "Under ₹1 Lakh", v: "lt1" },
  { t: "₹1 – 2 Lakh", v: "1-2" },
  { t: "Above ₹2 Lakh", v: "gt2" },
];

const CATERING: { t: string; d: string; v: string; i: FeatureIcon }[] = [
  { t: "In-house Catering", d: "The venue serves the food", v: "in-house", i: "chef" },
  { t: "Outside Catering", d: "Bring your own caterer", v: "external", i: "truck" },
];

const WHY: { t: string; d: string; i: FeatureIcon }[] = [
  { t: "Approved Venues", d: "Reviewed before they go live", i: "shield" },
  { t: "Open Dates", d: "Booked dates shown on the calendar", i: "calendar" },
  { t: "Clear Prices", d: "Every space shows its price", i: "rupee" },
  { t: "Food Too", d: "Add catering to the same event", i: "utensils" },
  { t: "Booking Support", d: "Help from shortlist to site visit", i: "headset" },
];

const STEPS = ["Share Your Date & Guests", "Compare Venues & Spaces", "Visit the Venue", "Confirm Your Booking"];

const cityName = (id: string) => cities.find((c) => c.id === id)?.name ?? id;

/** One live venue card in the red band. */
function VenueCard({ v }: { v: VenueRecord }) {
  return (
    <Link href={`/venues/${v.id}`} className={`focus-ring group flex w-[62%] shrink-0 snap-start flex-col overflow-hidden sm:w-[32%] lg:w-auto ${cardBase}`}>
      <span className="relative block aspect-[4/3] w-full overflow-hidden bg-cream/40">
        <Image
          src={v.image}
          alt={v.name}
          fill
          unoptimized={v.image.startsWith("/api/")}
          sizes="(min-width:1024px) 280px, 62vw"
          className="object-cover transition duration-300 group-hover:scale-[1.04]"
        />
      </span>
      <span className="flex flex-1 flex-col gap-0.5 px-3 py-2.5">
        <span className="line-clamp-1 text-[14px] font-bold leading-snug text-maroon">{v.name}</span>
        <span className="line-clamp-1 text-[12px]">{[v.type, cityName(v.city)].filter(Boolean).join(" · ")}</span>
        {v.priceFrom && <span className="text-[12.5px] font-semibold">From {v.priceFrom}</span>}
      </span>
    </Link>
  );
}

export default function VenueLanding({ venues }: { venues: VenueRecord[] | null }) {
  const live = (venues ?? []).filter((v) => v.image).slice(0, 4);

  return (
    <div className="bg-white pb-12 text-ink sm:pb-16">
      <ServiceHero
        eyebrow="Venues"
        title={
          <>
            The Perfect Venue
            <br />
            for Your Celebration
          </>
        }
        sub="Banquet halls, lawns, resorts and farmhouses for weddings, parties and corporate events. See spaces, prices and open dates before you book."
        trust={[["shield", "Approved", "Venues"], ["calendar", "Open Dates", "Shown"], ["rupee", "Prices", "Up Front"]]}
        primary={{ label: "Find Venues", href: FIND }}
        secondary={{ label: "Get Venue Help", href: HELP }}
        image="/landing/venue/hero.jpg"
        imageClass="object-[70%_50%]"
      />

      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <div className="-mt-4 md:-mt-12">
          <LandingFinder
            icon="building"
            title={["Find the Right Venue", "for Your Event"]}
            submit="Find Venues"
            action={{ mode: "search", path: FIND }}
            fields={[
              {
                key: "type",
                param: "type",
                label: "Venue Type",
                icon: "building",
                kind: "select",
                options: ["Banquet Hall", "Open Lawn", "Resort", "Hotel", "Convention Center", "Farmhouse"].map((t) => ({ label: t })),
              },
              { key: "guests", param: "guests", label: "Guests", icon: "users", kind: "select", options: GUESTS.map((g) => ({ label: g.t, value: g.v })) },
              { key: "budget", param: "budget", label: "Budget", icon: "rupee", kind: "select", options: BUDGETS.map((b) => ({ label: b.t, value: b.v })) },
              { key: "q", param: "q", label: "Location", icon: "pin", kind: "text", placeholder: "City / area" },
            ]}
          />
        </div>

        <ServiceCards
          title="A Venue for Every Kind of Event"
          sub="From indoor halls to open lawns, find the space that suits your guests and your style."
          cards={TYPES}
        />

        <div className="grid gap-5 pt-8 lg:grid-cols-[1.05fr_1fr]">
          <Panel title="Venues for Every Occasion">
            <div className="grid grid-cols-3 gap-2.5">
              {OCCASIONS.map(([t, i]) => (
                <PhotoTile key={t} label={t} image={i} href={FIND} ratio="16 / 9" />
              ))}
            </div>
          </Panel>
          <Panel title="What to Check Before You Book">
            <IconGrid items={CHECKS} cols="grid-cols-4 lg:grid-cols-2" />
            <p className="mt-3 text-[12.5px] leading-snug">Every venue page shows its spaces, prices, catering rules and booked dates, so you can compare before you call.</p>
          </Panel>
        </div>

        <div className="grid gap-5 pt-5 lg:grid-cols-[1.05fr_1fr]">
          <Panel title="Venues by Guest Count">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-2">
              {GUESTS.map((g) => (
                <Link
                  key={g.v}
                  href={`/venues?guests=${encodeURIComponent(g.v)}`}
                  className={`focus-ring flex flex-col items-center px-2 py-4 text-center ${cardBase}`}
                >
                  <span className="text-[1.15rem] font-bold leading-tight text-maroon">{g.t}</span>
                  <span className="text-[11px] font-semibold uppercase tracking-wide">Guests</span>
                  <span className="mt-1.5 text-[11.5px] leading-snug">{g.d}</span>
                </Link>
              ))}
            </div>
          </Panel>
          <FeaturePanel
            title="Venue and Food, Planned Together"
            image="/landing/venue/lantern.jpg"
            imageAlt="A lantern-lit walkway at an evening wedding"
            points={["Shortlist venues free on your date", "Add caterers and live counters", "Add decor and event essentials", "One team to coordinate the day"]}
            cta={{ label: "Plan My Event", href: HELP }}
          />
        </div>

        {live.length >= 2 && (
          <RedBand title="Venues on Bhojpatra" sub="Approved venues with real photos, spaces and prices. Open one to see its booked dates.">
            <BandStrip cols={4}>
              {live.map((v) => (
                <VenueCard key={v.id} v={v} />
              ))}
            </BandStrip>
            <Link href={FIND} className="focus-ring mx-auto mt-3 flex w-fit items-center gap-1.5 text-[14px] font-semibold text-maroon underline underline-offset-4">
              See all venues
            </Link>
          </RedBand>
        )}

        <div className="grid gap-5 pt-6 lg:grid-cols-[1.45fr_1fr]">
          <Panel title="Venues for Every Budget">
            <div className="grid grid-cols-3 gap-2.5">
              {BUDGETS.map((b) => (
                <Link
                  key={b.v}
                  href={`/venues?budget=${b.v}`}
                  className={`focus-ring flex flex-col items-center px-2 py-4 text-center ${cardBase}`}
                >
                  <span className="text-[11px]">Venue price</span>
                  <span className="text-[1.05rem] font-bold leading-tight text-maroon sm:text-[1.2rem]">{b.t}</span>
                  <span className="mt-1.5 text-[12px] font-semibold text-maroon underline underline-offset-2">See venues</span>
                </Link>
              ))}
            </div>
            <p className="mt-3 text-[12.5px] leading-snug">Prices are set by each venue for each space. Ask us for a quote that includes food and decor.</p>
          </Panel>
          <Panel title="Catering at the Venue">
            <div className="grid grid-cols-2 gap-2.5">
              {CATERING.map((c) => (
                <Link key={c.v} href={`/venues?catering=${c.v}`} className={`focus-ring flex flex-col items-center px-2 py-3 text-center ${cardBase}`}>
                  <Icon name={c.i} className="h-7 w-7 text-maroon" />
                  <span className="mt-1.5 text-[13.5px] font-bold leading-tight text-maroon">{c.t}</span>
                  <span className="mt-0.5 text-[11.5px] leading-snug">{c.d}</span>
                </Link>
              ))}
            </div>
          </Panel>
        </div>

        <WhyHow why={WHY} steps={STEPS} />

        <BhojpatraWorld current="venues" />

        <EnquireSection
          title="Get Help Finding a Venue"
          subtitle="Share your date, city and guest count. Our team will call you with venues that are free and fit your budget."
          subject="Venue enquiry (landing page)"
          context="Venues page: wants help finding a venue"
          notePlaceholder="Event date, city / area, number of guests, budget…"
        />

        <ClosingBanner
          title="Ready to Find Your Venue?"
          text="Compare approved venues, check open dates and book with confidence."
          primary={{ label: "Find Venues", href: FIND }}
          secondary={{ label: "Get Venue Help", href: HELP }}
        />
      </div>
    </div>
  );
}

