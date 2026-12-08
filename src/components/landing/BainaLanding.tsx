import BhojpatraWorld from "@/components/landing/BhojpatraWorld";
import Image from "next/image";
import Link from "next/link";
import { Icon, cardBase, type FeatureIcon } from "@/components/landing/LandingParts";
import LandingFinder from "@/components/landing/LandingFinder";
import CmsBainaPrice from "@/components/landing/CmsBainaPrice";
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
import { cities, type VendorListing } from "@/lib/data";
import { BAINA_MIN_BOXES } from "@/lib/bookingPricing";
import { photoNeedsUnoptimized } from "@/lib/photoLinks";

/**
 * /baina-gifts — the Baina & gifting landing page, built to the /catering
 * pattern: hero, gift-order finder (fills the call-back form), gift types,
 * occasions + packaging, sweets + custom box, a red band of the live sweet
 * houses, order sizes (Signature box price from Content Control) + gifting
 * notes, why/how, call-back form and closing banner.
 * Photos in /public/landing/baina are CC0 (see SOURCES.md there).
 */

const img = (n: string) => `/landing/baina/${n}.jpg`;
const SHOP = "/baina-box";
const QUOTE = "#enquire";

const GIFTS = [
  { title: "Baina Boxes", text: "Traditional boxes of mithai and dry fruits for guests.", image: img("hero"), href: SHOP },
  { title: "Mithai Boxes", text: "Assorted sweets from famous sweet houses.", image: img("mithai_platter"), href: SHOP },
  { title: "Dry Fruit Boxes", text: "Almonds, cashews, pistas and more in gift packs.", image: img("dryfruit_mix"), href: SHOP },
  { title: "Gift Hampers", text: "Hampers that mix sweets, snacks and keepsakes.", image: img("hamper"), href: SHOP },
  { title: "Festive Gifts", text: "Boxes for Diwali, Rakhi, Holi and Eid.", image: img("diwali"), href: SHOP },
  { title: "Corporate Gifting", text: "Bulk boxes for teams, clients and partners.", image: img("gift_boxes"), href: QUOTE },
];

const OCCASIONS: [string, string][] = [
  ["Wedding", "wedding_hands"],
  ["Engagement", "shagun"],
  ["Mehendi", "mehendi"],
  ["Tilak & Shagun", "wedding_safa"],
  ["Diwali", "diwali"],
  ["Housewarming", "mithai_shop"],
  ["Birthday", "laddoo_box"],
  ["Thank-you Gifts", "gift_boxes"],
  ["Corporate", "hamper"],
];

const PACKAGING: { t: string; d: string; i: FeatureIcon }[] = [
  { t: "Names on Box", d: "Couple or family names", i: "heart" },
  { t: "Company Logo", d: "Sleeves for corporate orders", i: "building" },
  { t: "Ribbon & Wrap", d: "Festive wraps and bows", i: "gift" },
  { t: "Message Card", d: "A note inside each box", i: "menu" },
  { t: "Box Sizes", d: "From small to grand boxes", i: "box" },
  { t: "Mixed Brands", d: "Sweets from many houses", i: "store" },
  { t: "Bulk Packing", d: "Packed and counted for you", i: "badge" },
  { t: "Delivery", d: "To your home, venue or office", i: "truck" },
];

const SWEETS: [string, string][] = [
  ["Kaju Katli", "kaju_silver"],
  ["Laddoo", "laddoo"],
  ["Barfi", "barfi"],
  ["Jalebi", "jalebi"],
  ["Rasgulla", "rasgulla"],
  ["Boondi", "boondi"],
  ["Dry Fruits", "dryfruit_tray"],
  ["Assorted Mithai", "mithai_shop"],
];

const SIZES = [
  { t: "A Few Boxes", d: "For family, close friends and small functions.", cta: "Shop Boxes", href: SHOP },
  { t: "25 – 100 Boxes", d: "For wedding guests, shagun and family events.", cta: "Get a Quote", href: QUOTE },
  { t: "100+ Boxes", d: "Bulk and corporate orders with custom packing.", cta: "Get a Quote", href: QUOTE },
];

const NOTES: { t: string; i: FeatureIcon }[] = [
  { t: "Pure Veg Sweets", i: "leaf" },
  { t: "Sugar-Free Options", i: "sprout" },
  { t: "Fresh Mithai", i: "flame" },
  { t: "Long-Lasting Dry Fruits", i: "shield" },
  { t: "Jain-Friendly", i: "hand" },
  { t: "Kids' Treats", i: "family" },
  { t: "Diwali Specials", i: "gift" },
  { t: "Wedding Specials", i: "heart" },
];

const WHY: { t: string; d: string; i: FeatureIcon }[] = [
  { t: "Many Sweet Houses", d: "Compare brands in one place", i: "store" },
  { t: "Every Occasion", d: "Weddings, festivals & offices", i: "gift" },
  { t: "Custom Packing", d: "Names, logos and notes", i: "box" },
  { t: "Bulk Orders", d: "A few boxes or a few thousand", i: "building" },
  { t: "Order Support", d: "Help from choice to delivery", i: "headset" },
];

const STEPS = ["Tell Us the Occasion", "Pick Sweets & Boxes", "Choose Packaging", "We Deliver"];

const cityName = (id: string) => cities.find((c) => c.id === id)?.name ?? id;

/** One live sweet house in the red band. */
function SweetHouse({ v }: { v: VendorListing }) {
  return (
    <Link href={`/vendors/${v.id}/baina`} className={`focus-ring group flex w-[46%] shrink-0 snap-start flex-col overflow-hidden sm:w-[24%] lg:w-auto ${cardBase}`}>
      <span className="relative block aspect-[4/3] w-full overflow-hidden bg-cream/40">
        <Image
          src={v.image}
          alt={v.name}
          fill
          unoptimized={photoNeedsUnoptimized(v.image)}
          sizes="(min-width:1024px) 200px, 46vw"
          className="object-cover transition duration-300 group-hover:scale-[1.04]"
        />
      </span>
      <span className="flex flex-1 flex-col gap-0.5 px-2.5 py-2">
        <span className="line-clamp-1 text-[13.5px] font-bold leading-snug text-maroon">{v.name}</span>
        {v.city && <span className="line-clamp-1 text-[11.5px]">{cityName(v.city)}</span>}
      </span>
    </Link>
  );
}

export default function BainaLanding({ sweetHouses }: { sweetHouses: VendorListing[] }) {
  const houses = sweetHouses.filter((v) => v.image).slice(0, 6);
  // A band with one or two cards looks empty; until more sweet houses list,
  // the gift-type rows above carry the page.
  const showHouses = houses.length >= 3;

  return (
    <div className="bg-white pb-12 text-ink sm:pb-16">
      <ServiceHero
        eyebrow="Baina & Gifting"
        title={
          <>
            Sweet Gifts for
            <br />
            Every Occasion
          </>
        }
        sub="Traditional Baina, mithai boxes, dry fruits and gift hampers from trusted sweet houses, packed for weddings, festivals and corporate gifting."
        trust={[["store", "Many Sweet", "Houses"], ["box", "Custom", "Packaging"], ["building", "Bulk &", "Corporate"]]}
        primary={{ label: "Shop Baina Boxes", href: SHOP }}
        secondary={{ label: "Bulk Enquiry", href: QUOTE }}
        image={img("hero")}
      />

      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <div className="-mt-4 md:-mt-12">
          <LandingFinder
            icon="gift"
            title={["Plan Your", "Gift Order"]}
            submit="Get Box Options"
            action={{ mode: "enquire" }}
            fields={[
              {
                key: "occasion",
                label: "Occasion",
                icon: "calendar",
                kind: "select",
                options: ["Wedding", "Engagement", "Diwali / Festival", "Housewarming", "Birthday", "Corporate", "Other"].map((o) => ({ label: o })),
              },
              {
                key: "boxes",
                label: "Boxes Needed",
                icon: "box",
                kind: "select",
                // Orders start at BAINA_MIN_BOXES (25) — no band below it.
                options: [`${BAINA_MIN_BOXES} – 50`, "51 – 100", "101 – 250", "251+"].map((o) => ({ label: o })),
              },
              {
                key: "budget",
                label: "Budget per Box",
                icon: "rupee",
                kind: "select",
                options: ["Under ₹500", "₹500 – 1,000", "₹1,000 – 2,000", "₹2,000+"].map((o) => ({ label: o })),
              },
              { key: "date", label: "Needed By", icon: "calendar", kind: "date" },
            ]}
          />
        </div>

        <ServiceCards
          title="Everything for Thoughtful Gifting"
          sub="From traditional Baina to corporate hampers, all from trusted sweet houses."
          cards={GIFTS}
        />

        <div className="grid gap-5 pt-8 lg:grid-cols-[1.05fr_1fr]">
          <Panel title="Gifts for Every Occasion">
            <div className="grid grid-cols-3 gap-2.5">
              {OCCASIONS.map(([t, i]) => (
                <PhotoTile key={t} label={t} image={img(i)} href={SHOP} ratio="16 / 9" />
              ))}
            </div>
          </Panel>
          <Panel title="Packaging & Personal Touches">
            <IconGrid items={PACKAGING} cols="grid-cols-2 sm:grid-cols-4 lg:grid-cols-2" />
          </Panel>
        </div>

        <div className="grid gap-5 pt-5 lg:grid-cols-[1.05fr_1fr]">
          <Panel title="Explore by Sweet">
            <div className="grid grid-cols-4 gap-2.5">
              {SWEETS.map(([t, i]) => (
                <PhotoTile key={t} label={t} image={img(i)} href={SHOP} ratio="4 / 3" small />
              ))}
            </div>
          </Panel>
          <FeaturePanel
            title="Build a Custom Box"
            image={img("laddoo_box")}
            imageAlt="A box of fresh laddoos"
            points={["Mix sweets from different sweet houses", "Choose the box size and count", "Add names, a logo or a message", "Get a quote for your order"]}
            cta={{ label: "Create My Custom Box", href: QUOTE }}
          />
        </div>

        {showHouses && (
          <RedBand title="Sweet Houses on Bhojpatra" sub="Order Baina and sweet boxes straight from the sweet houses listed with us.">
            <BandStrip cols={6}>
              {houses.map((v) => (
                <SweetHouse key={v.id} v={v} />
              ))}
            </BandStrip>
            <Link href={SHOP} className="focus-ring mx-auto mt-3 flex w-fit text-[14px] font-semibold text-maroon underline underline-offset-4">
              See all sweet houses
            </Link>
          </RedBand>
        )}

        <div className="grid gap-5 pt-6 lg:grid-cols-[1.45fr_1fr]">
          <Panel title="Gift Orders of Every Size">
            <div className="-mx-4 flex snap-x gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-5 sm:px-5 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0">
              <div className="flex w-[44%] shrink-0 snap-start flex-col rounded-[14px] border border-maroon/40 bg-cream/25 p-3 shadow-card sm:w-[30%] lg:w-auto">
                <p className="text-center text-[15px] font-bold leading-tight text-maroon">Signature Baina Box</p>
                <p className="mt-0.5 text-center text-[11.5px] leading-tight">Bhojpatra&apos;s multi-brand box</p>
                <div className="relative mt-2.5 aspect-[16/9] w-full overflow-hidden rounded-[10px]">
                  <Image src="/baina/signature-box.jpg" alt="The Bhojpatra Signature Baina Box" fill sizes="200px" className="object-cover" />
                </div>
                <p className="mt-2.5 flex-1 text-[17px] font-bold leading-tight text-maroon">
                  <CmsBainaPrice fallback="See prices" />
                </p>
                <Link href={SHOP} className="focus-ring mt-2 rounded-lg bg-maroon px-2 py-2 text-center text-[12px] font-semibold text-white">
                  Shop Now
                </Link>
              </div>
              {SIZES.map((s) => (
                <div key={s.t} className="flex w-[44%] shrink-0 snap-start flex-col rounded-[14px] border border-cream/70 bg-white p-3 shadow-card sm:w-[30%] lg:w-auto">
                  <Icon name="box" className="mx-auto h-8 w-8 text-maroon" />
                  <p className="mt-1.5 text-center text-[15px] font-bold leading-tight text-maroon">{s.t}</p>
                  <p className="mt-1 flex-1 text-center text-[11.5px] leading-snug">{s.d}</p>
                  <Link
                    href={s.href}
                    className={`focus-ring mt-3 rounded-lg px-2 py-2 text-center text-[12px] font-semibold ${s.href === SHOP ? "bg-maroon text-white" : "border border-maroon text-maroon"}`}
                  >
                    {s.cta}
                  </Link>
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="Tell Us What Your Guests Need">
            <IconGrid items={NOTES} cols="grid-cols-4" />
            <p className="mt-3 text-[12.5px] leading-snug">Mention any of these in your enquiry and we&apos;ll match you with sweet houses that offer them.</p>
          </Panel>
        </div>

        <WhyHow why={WHY} steps={STEPS} />

        <BhojpatraWorld current="baina" />

        <EnquireSection
          title="Planning a Bulk or Custom Order?"
          subtitle="Tell us the occasion, how many boxes and your budget. Our team will call you with box options and prices."
          subject="Baina / gift box enquiry (landing page)"
          context="Baina & Gifts page: wants help with a gift order"
          notePlaceholder="Occasion, number of boxes, budget per box, delivery date…"
        />

        <ClosingBanner
          title="Make Every Gift Memorable"
          text="Pick from trusted sweet houses, add your personal touch and we'll handle the rest."
          primary={{ label: "Shop Baina Boxes", href: SHOP }}
          secondary={{ label: "Bulk Enquiry", href: QUOTE }}
        />
      </div>
    </div>
  );
}
