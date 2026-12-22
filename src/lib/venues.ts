/**
 * Venue helpers — shared between the venue catalogue, the venue-owner
 * registration panel, the standalone venue booking flow and the catering
 * wizard (which can fold a venue fee into a feast order).
 *
 * Venues come from two places:
 *   • the curated static seed in `data.ts` (`venues`), and
 *   • owner-registered venues persisted to `data/venues.json` via `/api/venues`
 *     (a Venue-Owner partner publishes these from their dashboard).
 *
 * Both are surfaced together so a registered venue lists, is selectable and is
 * bookable exactly like a seed venue. There's no venue pricing engine — the
 * booking fee is the venue's headline price (numeric `price`, parsed from the
 * display `priceFrom` for seed venues).
 */

import { venues as staticVenues, cities, type Venue } from "@/lib/data";
import { money } from "@/lib/money";

/** Booking fee → 18% GST, with a 10% advance to lock the date (matches the
 *  catering wizard's conventions). */
export const VENUE_GST_RATE = 0.18;
export const VENUE_ADVANCE_RATE = 0.1;

/** Approval state for owner-registered venues — a pre-approval model: a newly
 *  published venue is "Pending" and stays OFF every customer surface (catalogue,
 *  detail page, booking flow) until an admin marks it "Approved"; "Hidden" is an
 *  admin takedown. Legacy records saved before approvals carry no status and are
 *  grandfathered as visible. */
export type VenueStatus = "Pending" | "Approved" | "Hidden";

/** The fixed venue-type vocabulary used across the seed catalogue + filters. */
export const VENUE_TYPES = [
  "Banquet Hall",
  "Open Lawn",
  "Convention Center",
  "Hotel Ballroom",
  "Resort",
  "Heritage Venue",
  "Farmhouse",
] as const;

/** Who may cater at the venue — owner-declared, shown on cards + filterable on
 *  /venues. Absent on legacy records ("not stated"). */
export const VENUE_CATERING = ["in-house", "external", "both"] as const;
export type VenueCatering = (typeof VENUE_CATERING)[number];

export function isVenueCatering(v: unknown): v is VenueCatering {
  return typeof v === "string" && (VENUE_CATERING as readonly string[]).includes(v);
}

/** The space categories a venue can offer, each priced separately. */
export type VenueSpaceKey =
  | "banquet"
  | "lawn"
  | "terrace"
  | "conference"
  | "rooms";

/** An owner-chosen space a venue offers, with its own booking fee in ₹. */
export interface VenueSpacePrice {
  key: VenueSpaceKey;
  price: number;
  /** How many of this space the venue has. Two lawns list as "Open Lawn 1" and
   *  "Open Lawn 2" (each separately bookable); guest rooms use it as the
   *  inventory the room counter is capped at. Absent = one. */
  units?: number;
}

/** Ceiling on how many of one space a venue can declare (2 lawns, 40 rooms…).
 *  Halls/lawns become one selectable card each, so they get the tighter cap. */
export const VENUE_MAX_UNITS = 40;
export const VENUE_MAX_SPACE_UNITS = 6;

/** Guest rooms a venue is assumed to have when the owner didn't say. */
export const VENUE_DEFAULT_ROOMS = 10;

/** Sanitise an owner-entered unit count into `1…max`. */
export function clampUnits(n: unknown, max = VENUE_MAX_UNITS): number {
  const v = Math.round(Number(n));
  return Number.isFinite(v) && v > 0 ? Math.min(v, max) : 1;
}

/** Cap on the photos a venue lists (cover = first). */
export const VENUE_MAX_IMAGES = 8;

/**
 * An owner-registered venue as persisted on disk (`data/venues.json`). Mirrors
 * the seed `Venue` shape, plus a numeric booking fee and owner attribution so
 * the venue's bookings can be credited back to the Venue-Owner partner.
 */
export interface VenueRecord {
  id: string;
  name: string;
  city: string; // matches an id in `cities`
  location: string;
  /** Primary venue type — always `types[0]` when `types` is set. Kept so every
   *  single-type consumer (cards, filters, seed data) keeps working. */
  type: string;
  /** Every type the owner picked (catalogue or their own), primary first.
   *  Absent on legacy records — read through {@link venueTypesOf}. */
  types?: string[];
  capacity: string;
  /** Display price, e.g. "₹85,000". */
  priceFrom: string;
  /** Numeric booking fee in ₹ — what the standalone booking charges. */
  price: number;
  rating: number;
  reviews: number;
  image: string;
  /** Full ordered photo gallery (first = cover). `image` mirrors the first
   *  entry so single-image consumers keep working. Absent on legacy records. */
  images?: string[];
  /** The spaces this venue offers with owner-set prices. Absent on legacy
   *  records, whose spaces are derived from the headline fee instead. */
  spaces?: VenueSpacePrice[];
  /** Catering arrangement the owner allows (see `VenueCatering`). */
  catering?: VenueCatering;
  /** The owner's own words about the venue (optional, ≤ VENUE_DESCRIPTION_MAX). */
  description?: string;
  /** Facilities the owner ticked from {@link VENUE_AMENITIES}, plus any they
   *  typed themselves (catalogue ones first). */
  amenities?: string[];
  /** Referral code of the Venue-Owner partner who published this venue. */
  ownerCode: string;
  ownerName?: string;
  phone?: string;
  createdAt: string;
  /** Admin approval state (see `VenueStatus`). Absent on legacy records = live. */
  status?: VenueStatus;
  /** Admin has verified the venue's details (owner identity, location, capacity)
   *  after reviewing the application. A venue must be verified before it can be
   *  published (`status` → "Approved"). Absent on legacy records = grandfathered
   *  as verified so nothing already live is gated. */
  verified?: boolean;
  /** Soft-deleted by its owner; hidden from the catalogue and lookups. */
  deleted?: boolean;
}

/**
 * A venue ready to be booked — the seed `Venue` fields plus a numeric fee and
 * (for owner-registered venues) the owner's attribution. `registered` marks the
 * owner-published ones apart from the static seed catalogue.
 */
export interface BookableVenue extends Venue {
  price: number;
  types?: string[];
  images?: string[];
  spaces?: VenueSpacePrice[];
  catering?: VenueCatering;
  description?: string;
  amenities?: string[];
  ownerCode?: string;
  ownerName?: string;
  phone?: string;
  registered?: boolean;
}

/** Owner-written venue description cap (characters). */
export const VENUE_DESCRIPTION_MAX = 1000;

/** Facilities a venue owner can tick on their listing. */
export const VENUE_AMENITIES = [
  "Parking",
  "Air conditioning",
  "Power backup",
  "Bridal room",
  "Stage",
  "DJ / sound allowed",
  "Wheelchair access",
  "Valet",
] as const;

/** Longest owner-typed venue type / facility, in characters. */
export const VENUE_CUSTOM_MAX_LEN = 40;
/** Most venue types one listing may carry. */
export const VENUE_MAX_TYPES = 6;
/** Most facilities one listing may carry (catalogue + owner-typed). */
export const VENUE_MAX_AMENITIES = 20;

/** Trim, collapse inner whitespace and cap an owner-typed label; "" if unusable. */
export function cleanVenueLabel(v: unknown): string {
  if (typeof v !== "string") return "";
  return v.replace(/\s+/g, " ").trim().slice(0, VENUE_CUSTOM_MAX_LEN).trim();
}

/** Normalise a list of labels: drop blanks, snap a catalogue match to its
 *  canonical spelling, de-dupe case-insensitively, keep first-seen order. */
function cleanLabelList(v: unknown, catalogue: readonly string[]): string[] {
  if (!Array.isArray(v)) return [];
  const byKey = new Map(catalogue.map((c) => [c.toLowerCase(), c]));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of v) {
    const label = cleanVenueLabel(raw);
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(byKey.get(key) ?? label);
  }
  return out;
}

/** Facilities: catalogue ones in catalogue order, then the owner's own (in the
 *  order typed), de-duplicated and capped at {@link VENUE_MAX_AMENITIES}. */
export function cleanVenueAmenities(v: unknown): string[] {
  const list = cleanLabelList(v, VENUE_AMENITIES);
  const known = VENUE_AMENITIES.filter((a) => list.includes(a));
  const custom = list.filter((a) => !(VENUE_AMENITIES as readonly string[]).includes(a));
  return [...known, ...custom].slice(0, VENUE_MAX_AMENITIES);
}

/** Venue types as the owner ordered them (first = primary), catalogue matches
 *  snapped to canonical spelling, de-duplicated, capped at {@link VENUE_MAX_TYPES}. */
export function cleanVenueTypes(v: unknown): string[] {
  return cleanLabelList(v, VENUE_TYPES).slice(0, VENUE_MAX_TYPES);
}

/** Every type of a venue — `types` when set, else the single legacy `type`. */
export function venueTypesOf(v: { type: string; types?: string[] }): string[] {
  if (v.types?.length) return v.types;
  return v.type ? [v.type] : [];
}

/** Fallback venue photo used when an owner submits no (or an unusable) image URL. */
export const DEFAULT_VENUE_IMAGE =
  "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=600&q=70";

/** Remote hosts `next/image` can optimize — keep in sync with
 *  `images.remotePatterns` in next.config.ts. */
const VENUE_IMAGE_HOSTS = ["images.unsplash.com", "plus.unsplash.com"];
const VENUE_IMAGE_HOST_SUFFIX = ".public.blob.vercel-storage.com";

/**
 * Whether `next/image` can actually serve this source: a local `/public` path
 * or a remote host whitelisted under `images.remotePatterns` in
 * next.config.ts. Owners paste things like an unsplash.com *page* link (not an
 * image file), which would crash every card that renders it.
 */
export function isServableVenueImage(src: string | undefined): boolean {
  const url = (src ?? "").trim();
  if (url.startsWith("/")) return true;
  try {
    const { protocol, hostname } = new URL(url);
    return (
      protocol === "https:" &&
      (VENUE_IMAGE_HOSTS.includes(hostname) ||
        hostname.endsWith(VENUE_IMAGE_HOST_SUFFIX))
    );
  } catch {
    return false; /* not an absolute URL */
  }
}

/** A non-servable (or missing) venue image falls back to the default photo —
 *  the read-path guard for records stored before validation existed. */
export function sanitizeVenueImage(src: string | undefined): string {
  const url = (src ?? "").trim();
  return isServableVenueImage(url) ? url : DEFAULT_VENUE_IMAGE;
}

/** A venue's full photo list — cover first, deduped, never empty (falls back
 *  to the single `image`, then the default photo). */
export function venueImages(venue: {
  image?: string;
  images?: string[];
}): string[] {
  const all = [venue.image, ...(venue.images ?? [])]
    .map((s) => (s ?? "").trim())
    .filter((s) => isServableVenueImage(s));
  const unique = [...new Set(all)];
  return unique.length ? unique : [DEFAULT_VENUE_IMAGE];
}

/** Parse a display price like "₹1,20,000" or "₹85,000" → 120000 / 85000. */
export function parseVenuePrice(priceFrom: string): number {
  const digits = (priceFrom || "").replace(/[^0-9]/g, "");
  return digits ? Number(digits) : 0;
}

/** "300–600 Guests" → [300, 600]; "500 Guests" → [500, 500]; none → null. */
export function venueGuestRange(capacity: string | undefined): [number, number] | null {
  const nums = ((capacity ?? "").match(/\d[\d,]*/g) ?? []).map((n) =>
    Number(n.replace(/,/g, "")),
  );
  if (!nums.length) return null;
  return [Math.min(...nums), Math.max(...nums)];
}

/** Short Indian-style amount for tight tiles: 190000 → "₹1.9 L",
 *  12500000 → "₹1.25 Cr", 85000 → "₹85,000". */
export function compactRupees(n: number): string {
  const trim = (v: number) => String(Math.round(v * 100) / 100).replace(/\.0+$/, "");
  if (n >= 1e7) return `₹${trim(n / 1e7)} Cr`;
  if (n >= 1e5) return `₹${trim(n / 1e5)} L`;
  return money(n);
}

/** Format a numeric fee back into the "₹85,000" display style. */
export function formatVenuePrice(amount: number): string {
  return money(amount);
}

/** A URL/id-safe slug from a venue name, e.g. "Royal Palace" → "royal-palace". */
export function venueSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "venue"
  );
}

/** City id → display name (falls back to the id for unknown cities). */
export function venueCityName(id: string): string {
  return cities.find((c) => c.id === id)?.name ?? id;
}

/** City id → Hindi display name (falls back to the English name / id). */
export function venueCityNameHi(id: string): string {
  const c = cities.find((c) => c.id === id);
  return c?.nameHi ?? c?.name ?? id;
}

/** Hindi labels for the fixed venue-type vocabulary, keyed by English value. */
export const VENUE_TYPE_HI: Record<string, string> = {
  "Banquet Hall": "बैंक्वेट हॉल",
  "Open Lawn": "खुला लॉन",
  "Convention Center": "कन्वेंशन सेंटर",
  "Hotel Ballroom": "होटल बॉलरूम",
  Resort: "रिज़ॉर्ट",
  "Heritage Venue": "हेरिटेज वेन्यू",
  Farmhouse: "फ़ार्महाउस",
};

/** Localised venue-type label — the English value stays the source of truth. */
export function venueTypeLabel(type: string, lang: "en" | "hi"): string {
  return lang === "hi" ? (VENUE_TYPE_HI[type] ?? type) : type;
}

/** All of a venue's types, localised and joined for display ("Banquet Hall · Resort"). */
export function venueTypesLabel(v: { type: string; types?: string[] }, lang: "en" | "hi"): string {
  return venueTypesOf(v).map((t) => venueTypeLabel(t, lang)).join(" · ");
}

/**
 * A bookable space within a venue. The same venue offers more than one — an
 * indoor banquet hall AND an open lawn (both bookable & priced), plus guest
 * rooms offered per-room, `subject` to availability rather than booked online.
 */
export interface VenueSpaceOption {
  /** Unique id for this *instance* — "banquet", "lawn-1", "lawn-2", "rooms".
   *  A venue with two lawns yields two options, each independently selectable,
   *  so this (not `key`) is what a customer's selection is keyed on. */
  id: string;
  key: VenueSpaceKey;
  en: string;
  hi: string;
  icon: string;
  /** Booking fee for the space in ₹ (a per-room nightly rate for guest rooms). */
  price: number;
  /** Offered on request, subject to availability (guest rooms) — not a hall the
   *  customer commits to and pays for online. */
  subject?: boolean;
  /** Guest rooms only: how many the venue has, i.e. the counter's ceiling. */
  units?: number;
}

/** Everything about a space category except its price/instance identity — the
 *  fixed vocabulary the owner form offers and the customer surfaces label from.
 *  Order here is display order everywhere. */
export const VENUE_SPACE_CATALOG: Omit<VenueSpaceOption, "price" | "id">[] = [
  { key: "banquet", en: "Banquet Hall", hi: "बैंक्वेट हॉल", icon: "columns" },
  { key: "lawn", en: "Open Lawn", hi: "खुला लॉन", icon: "leaf" },
  { key: "terrace", en: "Rooftop / Terrace", hi: "रूफ़टॉप / छत", icon: "dome" },
  { key: "conference", en: "Conference Hall", hi: "कॉन्फ़्रेंस हॉल", icon: "briefcase" },
  { key: "rooms", en: "Guest Rooms", hi: "अतिथि कक्ष", icon: "house", subject: true },
];

export function isVenueSpaceKey(v: unknown): v is VenueSpaceKey {
  return VENUE_SPACE_CATALOG.some((c) => c.key === v);
}

/** Open lawns run ~20% larger than the indoor hall; guest rooms cost ~5% of the
 *  hall fee per room / night. Derived from the venue's headline fee so every
 *  venue — seed or owner-listed — gets sensible per-space pricing for free. */
export const VENUE_LAWN_PREMIUM = 1.2;
export const VENUE_ROOM_RATE = 0.05;

/**
 * Expand one space category into the individually bookable options it stands
 * for. A venue with two lawns lists "Open Lawn 1" and "Open Lawn 2" — separate
 * cards the customer ticks independently. Guest rooms are the exception: they
 * stay a single card carrying the room inventory, because the customer picks a
 * *quantity* of rooms rather than which particular room.
 */
function expandSpace(
  base: Omit<VenueSpaceOption, "price" | "id">,
  price: number,
  units: number,
): VenueSpaceOption[] {
  if (base.subject) {
    return [{ ...base, id: base.key, price, units: clampUnits(units) }];
  }
  const count = clampUnits(units, VENUE_MAX_SPACE_UNITS);
  if (count <= 1) return [{ ...base, id: base.key, price }];
  return Array.from({ length: count }, (_, i) => ({
    ...base,
    id: `${base.key}-${i + 1}`,
    en: `${base.en} ${i + 1}`,
    hi: `${base.hi} ${i + 1}`,
    price,
  }));
}

/**
 * The spaces a venue offers, one entry per individually bookable space. When
 * the owner set them explicitly (`spaces` on the record), those categories,
 * prices and unit counts are the truth. Otherwise — seed and legacy venues —
 * the classic trio is derived from the headline fee: a banquet hall (the "from"
 * price), an open lawn (a step up), and guest rooms (per room, subject to
 * availability). A lawn-type venue derives two lawns, since that's what a venue
 * that leads with its lawn almost always has.
 */
export function venueSpaceOptions(
  venue: Venue & { price?: number; spaces?: VenueSpacePrice[] },
): VenueSpaceOption[] {
  if (venue.spaces?.length) {
    // Catalog order, not submission order, so surfaces stay consistent.
    return VENUE_SPACE_CATALOG.flatMap((c) => {
      const set = venue.spaces!.find((s) => s.key === c.key);
      if (!set || set.price <= 0) return [];
      return expandSpace(
        c,
        set.price,
        set.units ?? (c.key === "rooms" ? VENUE_DEFAULT_ROOMS : 1),
      );
    });
  }
  const base =
    typeof venue.price === "number" && venue.price > 0
      ? venue.price
      : parseVenuePrice(venue.priceFrom);
  const rooms = Math.max(2000, Math.round((base * VENUE_ROOM_RATE) / 500) * 500);
  const lawns = venue.type === "Open Lawn" ? 2 : 1;
  return [
    ...expandSpace(
      { key: "banquet", en: "Banquet Hall", hi: "बैंक्वेट हॉल", icon: "columns" },
      base,
      1,
    ),
    ...expandSpace(
      { key: "lawn", en: "Open Lawn", hi: "खुला लॉन", icon: "leaf" },
      Math.round(base * VENUE_LAWN_PREMIUM),
      lawns,
    ),
    ...expandSpace(
      { key: "rooms", en: "Guest Rooms", hi: "अतिथि कक्ष", icon: "house", subject: true },
      rooms,
      VENUE_DEFAULT_ROOMS,
    ),
  ];
}

/** The spaces a customer selects & pays for online (banquet hall, open lawn) —
 *  everything except the on-request guest rooms. */
export function bookableSpaces(
  venue: Venue & { price?: number },
): VenueSpaceOption[] {
  return venueSpaceOptions(venue).filter((s) => !s.subject);
}

/** Localised name of one space instance ("Open Lawn 2" / "खुला लॉन 2"). */
export function spaceName(s: VenueSpaceOption, lang: "en" | "hi"): string {
  return lang === "hi" ? s.hi : s.en;
}

/**
 * What the chosen spaces come to before tax: every ticked hall/lawn at its own
 * fee, plus the per-room rate times however many guest rooms were asked for.
 * A customer can book the hall *and* both lawns *and* six rooms in one go, so
 * the quote is a sum rather than one selected space's price.
 */
export function venueQuote(
  spaces: VenueSpaceOption[],
  selectedIds: Iterable<string>,
  roomCount = 0,
): number {
  const picked = new Set(selectedIds);
  const halls = spaces
    .filter((s) => !s.subject && picked.has(s.id))
    .reduce((sum, s) => sum + s.price, 0);
  const roomsSpace = spaces.find((s) => s.subject);
  const rooms = roomsSpace
    ? Math.max(0, Math.min(roomCount, roomsSpace.units ?? VENUE_DEFAULT_ROOMS)) *
      roomsSpace.price
    : 0;
  return halls + rooms;
}

/** One entry per space *category* (both lawns collapse to "Open Lawn") — what
 *  prose about the venue should list rather than every numbered instance. */
export function venueSpaceKinds(
  venue: Venue & { price?: number; spaces?: VenueSpacePrice[] },
): VenueSpaceOption[] {
  const seen = new Set<VenueSpaceKey>();
  return venueSpaceOptions(venue).flatMap((s) => {
    if (seen.has(s.key)) return [];
    seen.add(s.key);
    const base = VENUE_SPACE_CATALOG.find((c) => c.key === s.key);
    // Strip the "1" suffix an expanded instance carries — prose wants the kind.
    return [{ ...s, en: base?.en ?? s.en, hi: base?.hi ?? s.hi }];
  });
}

/** "a, b और c" / "a, b and c" list joiner for the generated copy. */
function listJoin(items: string[], lang: "en" | "hi"): string {
  if (items.length <= 1) return items[0] ?? "";
  const sep = lang === "hi" ? " और " : " and ";
  return items.slice(0, -1).join(", ") + sep + items[items.length - 1];
}

/**
 * A readable, bilingual venue description generated from the venue's own fields
 * (type, locality, city, capacity, offered spaces). Every venue — seed or
 * owner-listed — gets sensible copy without hand-writing a description per
 * venue. Owner-set spaces drive the "offers" clause; legacy/seed venues keep
 * the classic lawn + hall + rooms line.
 */
export function venueDescription(
  venue: Venue & { spaces?: VenueSpacePrice[] },
  lang: "en" | "hi",
): string {
  const type = venueTypeLabel(venue.type, lang).toLowerCase();
  const locality = venue.location ? `${venue.location}, ` : "";
  // Prose lists categories, not numbered instances — "an open lawn", never
  // "an open lawn 1 and an open lawn 2".
  const explicit = venue.spaces?.length ? venueSpaceKinds(venue) : null;
  if (lang === "hi") {
    const cap = venue.capacity
      ? `, जिसमें ${venue.capacity.replace(/Guests/gi, "मेहमान")} की क्षमता है`
      : "";
    const offers = explicit
      ? `यहाँ ${listJoin(
          explicit.map((s) => (s.subject ? `(उपलब्धता अनुसार) ${s.hi}` : s.hi)),
          "hi",
        )} उपलब्ध हैं`
      : "यहाँ खुला लॉन, वातानुकूलित बैंक्वेट हॉल और (उपलब्धता अनुसार) अतिथि कक्ष उपलब्ध हैं";
    return `${venue.name}, ${locality}${venueCityNameHi(venue.city)} में एक ${type} है${cap}। ${offers} — शादी, रिसेप्शन और पारिवारिक आयोजनों के लिए उपयुक्त।`;
  }
  const article = /^[aeiou]/i.test(type) ? "an" : "a";
  const cap = venue.capacity
    ? ` with room for ${venue.capacity.replace(/Guests/gi, "guests")}`
    : "";
  const offers = explicit
    ? `It offers ${listJoin(
        explicit.map((s) => {
          if (s.key === "rooms") return "guest rooms on request";
          const n = s.en.toLowerCase();
          return `${/^[aeiou]/.test(n) ? "an" : "a"} ${n}`;
        }),
        "en",
      )}`
    : "It offers a landscaped open lawn, an air-conditioned banquet hall and guest rooms on request";
  return `${venue.name} is ${article} ${type} in ${locality}${venueCityName(venue.city)}${cap}. ${offers} — a versatile setting for weddings, receptions and family celebrations.`;
}

/** Make any seed/record venue bookable — derive the numeric fee when absent. */
export function toBookable(
  v: Venue & Partial<Pick<BookableVenue, "price" | "ownerCode" | "ownerName" | "phone" | "registered">>,
): BookableVenue {
  return {
    ...v,
    price: typeof v.price === "number" && v.price > 0 ? v.price : parseVenuePrice(v.priceFrom),
  };
}

/** The static seed catalogue, made bookable. */
export const staticBookableVenues: BookableVenue[] = staticVenues.map((v) => toBookable(v));

/**
 * The static catalogue is sample content (made-up halls, ratings and prices).
 * It stays OFF for the live site so customers only see — and can only book —
 * real, admin-approved venues. Flip to `true` for a demo build.
 */
export const SHOW_SAMPLE_VENUES = false;

/** The sample venues customers may see: empty while samples are off. */
export const publicSampleVenues: BookableVenue[] = SHOW_SAMPLE_VENUES
  ? staticBookableVenues
  : [];

/** Turn an owner record into a bookable venue, tagged as registered. */
export function recordToBookable(r: VenueRecord): BookableVenue {
  return {
    id: r.id,
    name: r.name,
    city: r.city,
    location: r.location,
    type: r.type,
    ...(r.types?.length ? { types: r.types } : {}),
    capacity: r.capacity,
    priceFrom: r.priceFrom || formatVenuePrice(r.price),
    rating: r.rating,
    reviews: r.reviews,
    image: r.image,
    images: r.images,
    spaces: r.spaces,
    catering: r.catering,
    ...(r.description ? { description: r.description } : {}),
    ...(r.amenities?.length ? { amenities: r.amenities } : {}),
    price: r.price,
    ownerCode: r.ownerCode,
    ownerName: r.ownerName,
    phone: r.phone,
    registered: true,
  };
}

/** A venue is visible to customers when its owner hasn't deleted it and an admin
 *  has approved it. Legacy records (no `status`) predate approvals and stay live
 *  so nothing already published disappears. */
export function isVenuePublic(v: VenueRecord): boolean {
  return !v.deleted && v.status !== "Pending" && v.status !== "Hidden";
}

/** Merge registered venues ahead of the (public) sample seed, de-duped by id. */
export function mergeVenues(registered: BookableVenue[]): BookableVenue[] {
  const seen = new Set(registered.map((v) => v.id));
  return [...registered, ...publicSampleVenues.filter((v) => !seen.has(v.id))];
}

/* ── Client fetchers ──────────────────────────────────────────────────────
 * Owner-registered venues live behind /api/venues; the seed catalogue ships in
 * the bundle. These helpers fetch the registered set and combine the two. */

/**
 * Venues already pulled down this session, keyed by id.
 *
 * The catalogue lists every venue in full, so by the time a customer taps a
 * card we *already* hold that venue's record. Remembering it here lets the
 * detail page paint instantly on the soft navigation instead of blocking on a
 * fresh round trip (module state survives client-side navigation). The network
 * fetch still runs behind the paint to refresh what's shown.
 */
const venueCache = new Map<string, BookableVenue>();

/**
 * Browser-only. On the server this module is shared by every request the
 * process serves, so `/venues` SSR (VenueExplorer seeds its state through
 * `rememberVenues`) used to fill it — and a later `/venues/[id]` SSR on the same
 * instance then rendered the full venue while the freshly loaded browser, cache
 * empty, rendered the skeleton: React hydration error #418. It also served one
 * request's venue data to the next. The server must always start from nothing.
 */
const canCache = typeof window !== "undefined";

/** Remember venues fetched by any surface so a later lookup is instant. */
export function rememberVenues(list: BookableVenue[]): void {
  if (!canCache) return;
  for (const v of list) venueCache.set(v.id, v);
}

/**
 * The venue we can render *right now* without waiting on the network — one
 * cached from the catalogue, else the static seed. `undefined` means we hold
 * nothing and the caller must wait for `fetchVenueById`.
 */
export function cachedVenue(id: string): BookableVenue | undefined {
  return (canCache ? venueCache.get(id) : undefined) ?? publicSampleVenues.find((v) => v.id === id);
}

/** Fetch every owner-registered venue (empty on any failure — seed still shows). */
export async function fetchRegisteredVenues(): Promise<BookableVenue[]> {
  try {
    const res = await fetch("/api/venues");
    if (!res.ok) return [];
    const data = (await res.json()) as { venues?: VenueRecord[] };
    const venues = (data.venues ?? []).map(recordToBookable);
    rememberVenues(venues);
    return venues;
  } catch {
    return [];
  }
}

/** Fetch the full bookable catalogue (registered + seed), registered first. */
export async function fetchAllVenues(): Promise<BookableVenue[]> {
  return mergeVenues(await fetchRegisteredVenues());
}

/**
 * Resolve one venue by id — checks the registered store, then the seed.
 *
 * Hits `/api/venues/[id]`, which reads the single row by primary key. The old
 * `/api/venues?id=` path pulled the *entire* venues table over the wire and
 * filtered it in JS, which is what made tapping a venue card feel dead.
 */
export async function fetchVenueById(id: string): Promise<BookableVenue | null> {
  const fromSeed = publicSampleVenues.find((v) => v.id === id);
  try {
    const res = await fetch(`/api/venues/${encodeURIComponent(id)}`);
    if (res.ok) {
      const data = (await res.json()) as { venue?: VenueRecord | null };
      if (data.venue) {
        const venue = recordToBookable(data.venue);
        if (canCache) venueCache.set(venue.id, venue);
        return venue;
      }
    }
    // A definitive miss (404 / unpublished) — only the seed can still answer.
    return fromSeed ?? null;
  } catch {
    // Offline or a network blip: keep whatever we already hold rather than
    // downgrading an already-rendered venue to "not found".
    return cachedVenue(id) ?? null;
  }
}
