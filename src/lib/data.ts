/**
 * Static content for the Bhojpatra marketing/booking scaffold.
 * Sourced from the brand mockup — swap with API/CMS data later.
 */

import type { StallBrief } from "@/lib/vendorStorefront";
import { DISH_PLACEHOLDER } from "@/lib/photoLinks";
import { siteStats } from "@/lib/siteStats";

export interface Stat {
  value: string;
  label: string;
  iconKey: string;
}

export interface Step {
  n: string;
  title: string;
  description: string;
  iconKey: string;
  image: string;
}

export interface Occasion {
  id: string;
  name: string;
  nameHi: string;
  icon: string; // emoji placeholder until real iconography is supplied
  image: string;
  /** Minimum advance-booking notice (in days) this occasion requires — bigger
   *  celebrations need more lead time to source and coordinate. Combined with
   *  the chosen package's own lead via `max()` in the booking flow. Admin-
   *  editable; omitted → `DEFAULT_OCCASION_LEAD_DAYS`. */
  leadDays?: number;
  /** A big function (wedding and its ceremonies) — booked as a full feast,
   *  never offered in the Single Stall flow. Admin-editable ("Shown in"). */
  feastOnly?: boolean;
}

export interface Category {
  id: string;
  name: string;
  nameHi: string;
  icon: string;
  image: string;
}

/** One line in a package's feature list. A `heading` item renders as a bold
    course header (e.g. "Main Course") without a tick/chevron; everything else
    is a normal listed item. */
export interface PackageFeature {
  label: string;
  labelHi: string;
  heading?: boolean;
  /** Closes the preceding course and renders at the top level — used so a
      trailing item (e.g. "1 Sweet") sits beside Welcome Drink / Starters
      rather than being nested inside the previous course. */
  standalone?: boolean;
}

export interface PackageTier {
  id: string;
  name: string;
  nameHi: string;
  price: string;
  unit: string;
  unitHi: string;
  popular?: boolean;
  /** Short label shown under the price (e.g. "Fixed Menu"). */
  tagline?: string;
  taglineHi?: string;
  /** The tier's positioning at a glance — three short claims that separate it
      from the tier above and below (brand reach · menu freedom · occasion
      scale). Rendered as one bullet-separated line directly under the tier
      name on every package card, so a guest can tell the tiers apart without
      reading the whole menu. Keep to three terse phrases. */
  differentiator?: string[];
  differentiatorHi?: string[];
  /** Guest-count range the package serves (e.g. "50–300 Guests"). */
  pax?: string;
  paxHi?: string;
  /** Occasions the tier suits best, shown as a "Perfect for" line on the
      package card (e.g. "Birthdays · Pujas · Family Gatherings"). */
  bestFor?: string;
  bestForHi?: string;
  /** Min / max guests this package supports — enforced in the booking flow. */
  minPax?: number;
  maxPax?: number;
  features: PackageFeature[];
  /** Closing note above the CTA — one line per entry. */
  footnote?: string[];
  footnoteHi?: string[];
  image: string;
}

export interface Specialist {
  id: string;
  name: string;
  rating: number;
  reviews: number;
  location: string;
  priceFrom: string;
  image: string;
}

export interface Venue {
  id: string;
  name: string;
  city: string; // matches an id in `cities`
  location: string; // locality / area within the city
  type: string; // Banquet Hall, Lawn, Resort, …
  capacity: string;
  priceFrom: string;
  rating: number;
  reviews: number;
  image: string;
}

/**
 * Curated, verified Unsplash food photography. Each URL is a stable
 * `images.unsplash.com/photo-…` asset (allow-listed in next.config.ts) with a
 * sizing query so the source download stays small before Next re-optimizes.
 */
const img = (id: string, w = 800) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=70`;

/**
 * The image a dish without its own photo shows: the Bhojpatra logo
 * placeholder. It used to borrow from a pool of stock food shots, but that
 * pool was the same art as the stall-type tiles and seed stall covers, so one
 * picture showed up as a tile, a stall and a dish at once. The arguments stay
 * so existing call sites keep working.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const dummyDishPhoto = (_seed?: string, _w?: number) => DISH_PLACEHOLDER;

export interface ValueProp {
  title: string;
  description: string;
  icon: string;
}

// Trust figures come from the single source in lib/siteStats.
export const stats: { value: string; label: string; iconKey: string }[] = [
  { value: siteStats.caterers.value, label: siteStats.caterers.label, iconKey: "users" },
  { value: siteStats.cities.value, label: siteStats.cities.label, iconKey: "pin" },
];

export const heroHighlights: { title: string; iconKey: string }[] = [
  { title: "Verified Specialists", iconKey: "shield" },
  { title: "Transparent Pricing", iconKey: "tag" },
  { title: "Compare & Choose Best", iconKey: "compare" },
  { title: "Easy Booking Process", iconKey: "calendar" },
  { title: "End to End Assistance", iconKey: "headset" },
];

export const steps: Step[] = [
  {
    n: "1",
    title: "Choose Occasion",
    description: "Select the type of celebration.",
    iconKey: "diya",
    image: img("photo-1414235077428-338989a2e8c0", 400),
  },
  {
    n: "2",
    title: "Select Package",
    description: "Pick a package that suits your needs.",
    iconKey: "chef",
    image: "/landing/catering/menu_thali.jpg",
  },
  {
    n: "3",
    title: "Choose Specialists",
    description: "Select the best specialists in each category.",
    iconKey: "userStar",
    image: img("photo-1599487488170-d11ec9c172f0", 400),
  },
  {
    n: "4",
    title: "Finalize & Book",
    description: "Review, confirm & book with ease.",
    iconKey: "clipboard",
    image: img("photo-1565557623262-b51c2513a641", 400),
  },
];

export const occasions: Occasion[] = [
  { id: "wedding", name: "Wedding", nameHi: "शादी", icon: "rings", image: img("photo-1414235077428-338989a2e8c0"), leadDays: 30, feastOnly: true },
  { id: "engagement", name: "Engagement", nameHi: "सगाई", icon: "lotus", image: img("photo-1519671482749-fd09be7ccebf"), leadDays: 21, feastOnly: true },
  { id: "tilak", name: "Tilak", nameHi: "तिलक", icon: "diya", image: img("photo-1631452180519-c014fe946bc7"), leadDays: 14, feastOnly: true },
  { id: "haldi", name: "Haldi", nameHi: "हल्दी", icon: "lotus", image: img("photo-1606491956689-2ea866880c84"), leadDays: 14, feastOnly: true },
  { id: "mehndi", name: "Mehndi", nameHi: "मेहंदी", icon: "leaf", image: img("photo-1546069901-ba9599a7e63c"), leadDays: 14, feastOnly: true },
  { id: "reception", name: "Reception", nameHi: "रिसेप्शन", icon: "glass", image: img("photo-1565557623262-b51c2513a641"), leadDays: 21, feastOnly: true },
  { id: "birthday", name: "Birthday Party", nameHi: "बर्थडे पार्टी", icon: "cake", image: img("photo-1530103862676-de8c9debad1d"), leadDays: 7 },
  { id: "corporate", name: "Corporate Event", nameHi: "कॉर्पोरेट इवेंट", icon: "briefcase", image: img("photo-1517248135467-4c7edcad34c4"), leadDays: 7 },
];

/** Small functions a single stall suits. Seeded into the admin Occasions list
 *  flagged `singleStallOnly` — offered in the Single Stall flow only, and the
 *  admin can rename, re-time, unflag or remove them like any other row. */
export const smallOccasions: {
  id: string;
  name: string;
  nameHi: string;
  leadDays: number;
  singleStallOnly: true;
}[] = [
  { id: "kitty-party", name: "Kitty Party", nameHi: "किटी पार्टी", leadDays: 2, singleStallOnly: true },
  { id: "get-together", name: "Family Get-together", nameHi: "पारिवारिक मिलन", leadDays: 2, singleStallOnly: true },
  { id: "anniversary", name: "Anniversary", nameHi: "सालगिरह", leadDays: 2, singleStallOnly: true },
  { id: "pooja", name: "Pooja / Satsang", nameHi: "पूजा / सत्संग", leadDays: 2, singleStallOnly: true },
  { id: "housewarming", name: "Housewarming", nameHi: "गृह प्रवेश", leadDays: 2, singleStallOnly: true },
  { id: "baby-shower", name: "Baby Shower", nameHi: "गोद भराई", leadDays: 2, singleStallOnly: true },
  { id: "office-party", name: "Office Party", nameHi: "ऑफिस पार्टी", leadDays: 2, singleStallOnly: true },
];

/**
 * Fallback advance-booking notice (in days) for an occasion without an explicit
 * `leadDays` — an admin-added occasion left blank, or the free-text "Other"
 * choice. Weddings/receptions carry longer leads above; anything unspecified
 * still needs a week's notice.
 */
export const DEFAULT_OCCASION_LEAD_DAYS = 7;

/** A crowd-favourite dish surfaced in the "Trending" panel per occasion. */
export interface TrendingDish {
  name: string;
  /** Short badge, e.g. "Bestseller", "Most Loved". Translated via a map in the
   *  PlanningFor component since the vocabulary is small and fixed. */
  tag: string;
  image: string;
}

export interface PlanningOccasion {
  id: string;
  name: string;
  nameHi: string;
  iconKey: string;
  image: string;
  /** One-line descriptor shown over the cinematic showcase for the occasion. */
  tagline: string;
  taglineHi: string;
  /** Up to 5 crowd-favourite dishes for this occasion. */
  trending: TrendingDish[];
}

/**
 * "Planning For" ribbon — the quick occasion selector shown as a row of
 * stamped pills. Selecting a pill reveals a single cinematic showcase image
 * for that occasion below the ribbon. Images are sized wide for a full-bleed
 * panel.
 */
const trendingImg = (id: string) => img(id, 120);

export const planningOccasions: PlanningOccasion[] = [
  {
    id: "any", name: "Any Occasion", nameHi: "कोई भी अवसर", iconKey: "sparkle", image: img("photo-1565557623262-b51c2513a641", 1400),
    tagline: "Whatever you're celebrating, we cater it beautifully.",
    taglineHi: "आप जो भी मना रहे हों, हम उसे खूबसूरती से कैटर करते हैं।",
    trending: [
      { name: "Paneer Butter Masala", tag: "Bestseller", image: trendingImg("photo-1631452180519-c014fe946bc7") },
      { name: "Dum Biryani", tag: "Most Loved", image: trendingImg("photo-1563379091339-03b21ab4a4f8") },
      { name: "Butter Naan", tag: "Trending", image: trendingImg("photo-1585937421612-70a008356fbe") },
      { name: "Gulab Jamun", tag: "Sweet Pick", image: trendingImg("photo-1601050690597-df0568f70950") },
      { name: "Chaat Platter", tag: "Crowd Fav", image: trendingImg("photo-1606491956689-2ea866880c84") },
    ],
  },
  {
    id: "wedding", name: "Wedding", nameHi: "शादी", iconKey: "rings", image: img("photo-1414235077428-338989a2e8c0", 1400),
    tagline: "Grand wedding feasts, flawlessly planned and served.",
    taglineHi: "भव्य शादी के भोज, बेहतरीन तरीके से प्लान और सर्व किए गए।",
    trending: [
      { name: "Mutton Rogan Josh", tag: "Bestseller", image: trendingImg("photo-1633945274405-b6c8069047b0") },
      { name: "Shahi Paneer", tag: "Most Loved", image: trendingImg("photo-1631452180519-c014fe946bc7") },
      { name: "Hyderabadi Biryani", tag: "Trending", image: trendingImg("photo-1563379091339-03b21ab4a4f8") },
      { name: "Malai Kofta", tag: "Crowd Fav", image: trendingImg("photo-1585937421612-70a008356fbe") },
      { name: "Rasmalai", tag: "Sweet Pick", image: trendingImg("photo-1601050690597-df0568f70950") },
    ],
  },
  {
    id: "corporate", name: "Corporate", nameHi: "कॉर्पोरेट", iconKey: "briefcase", image: img("photo-1517248135467-4c7edcad34c4", 1400),
    tagline: "Polished catering that impresses every guest.",
    taglineHi: "बेहतरीन कैटरिंग जो हर मेहमान को प्रभावित करे।",
    trending: [
      { name: "Veg Manchurian", tag: "Bestseller", image: trendingImg("photo-1585032226651-759b368d7246") },
      { name: "Pasta Counter", tag: "Trending", image: trendingImg("photo-1473093295043-cdd812d0e601") },
      { name: "Paneer Tikka", tag: "Most Loved", image: trendingImg("photo-1631452180519-c014fe946bc7") },
      { name: "Assorted Sandwiches", tag: "Quick Bite", image: trendingImg("photo-1565895405227-31cffbe0cf86") },
      { name: "Filter Coffee", tag: "Crowd Fav", image: trendingImg("photo-1437418747212-8d9709afab22") },
    ],
  },
  {
    id: "birthday", name: "Birthday", nameHi: "बर्थडे", iconKey: "gift", image: img("photo-1530103862676-de8c9debad1d", 1400),
    tagline: "Joyful spreads that make the day unforgettable.",
    taglineHi: "खुशियों भरे व्यंजन जो दिन को यादगार बना दें।",
    trending: [
      { name: "Cheese Pizza", tag: "Bestseller", image: trendingImg("photo-1565299624946-b28f40a0ae38") },
      { name: "Chilli Gobi", tag: "Trending", image: trendingImg("photo-1585032226651-759b368d7246") },
      { name: "Kulfi Falooda", tag: "Sweet Pick", image: trendingImg("photo-1601050690597-df0568f70950") },
      { name: "Spring Rolls", tag: "Crowd Fav", image: trendingImg("photo-1565895405227-31cffbe0cf86") },
      { name: "Chocolate Cake", tag: "Most Loved", image: trendingImg("photo-1578985545062-69928b1d9587") },
    ],
  },
  {
    id: "festival", name: "Festival", nameHi: "त्योहार", iconKey: "lantern", image: img("photo-1631452180519-c014fe946bc7", 1400),
    tagline: "Festive menus steeped in tradition.",
    taglineHi: "परंपरा में रचे-बसे त्योहारी मेन्यू।",
    trending: [
      { name: "Gajar Ka Halwa", tag: "Bestseller", image: trendingImg("photo-1601050690597-df0568f70950") },
      { name: "Chole Bhature", tag: "Most Loved", image: trendingImg("photo-1585937421612-70a008356fbe") },
      { name: "Puri Sabzi", tag: "Trending", image: trendingImg("photo-1606491956689-2ea866880c84") },
      { name: "Boondi Raita", tag: "Crowd Fav", image: trendingImg("photo-1565557623262-b51c2513a641") },
      { name: "Kaju Katli", tag: "Sweet Pick", image: trendingImg("photo-1631452180519-c014fe946bc7") },
    ],
  },
  {
    id: "house-party", name: "House Party", nameHi: "हाउस पार्टी", iconKey: "home", image: img("photo-1519225421980-715cb0215aed", 1400),
    tagline: "Effortless feasts for gatherings at home.",
    taglineHi: "घर की महफ़िलों के लिए आसान भोज।",
    trending: [
      { name: "Tandoori Chicken", tag: "Bestseller", image: trendingImg("photo-1633945274405-b6c8069047b0") },
      { name: "Veg Biryani", tag: "Most Loved", image: trendingImg("photo-1563379091339-03b21ab4a4f8") },
      { name: "Hara Bhara Kebab", tag: "Trending", image: trendingImg("photo-1631452180519-c014fe946bc7") },
      { name: "Pav Bhaji", tag: "Crowd Fav", image: trendingImg("photo-1606491956689-2ea866880c84") },
      { name: "Jalebi", tag: "Sweet Pick", image: trendingImg("photo-1601050690597-df0568f70950") },
    ],
  },
  {
    id: "pooja", name: "Pooja / Bhandara", nameHi: "पूजा / भंडारा", iconKey: "diya", image: img("photo-1606491956689-2ea866880c84", 1400),
    tagline: "Pure, satvik bhojan for every ritual.",
    taglineHi: "हर अनुष्ठान के लिए शुद्ध, सात्विक भोजन।",
    trending: [
      { name: "Kadhi Chawal", tag: "Bestseller", image: trendingImg("photo-1585937421612-70a008356fbe") },
      { name: "Aloo Puri", tag: "Most Loved", image: trendingImg("photo-1606491956689-2ea866880c84") },
      { name: "Sabudana Khichdi", tag: "Trending", image: trendingImg("photo-1630383249896-424e482df921") },
      { name: "Sooji Halwa", tag: "Sweet Pick", image: trendingImg("photo-1601050690597-df0568f70950") },
      { name: "Boondi Laddoo", tag: "Crowd Fav", image: trendingImg("photo-1631452180519-c014fe946bc7") },
    ],
  },
];

export const cities: { id: string; name: string; nameHi: string }[] = [
  { id: "lucknow", name: "Lucknow", nameHi: "लखनऊ" },
  { id: "delhi", name: "Delhi", nameHi: "दिल्ली" },
  { id: "mumbai", name: "Mumbai", nameHi: "मुंबई" },
  { id: "bengaluru", name: "Bengaluru", nameHi: "बेंगलुरु" },
  { id: "kolkata", name: "Kolkata", nameHi: "कोलकाता" },
  { id: "hyderabad", name: "Hyderabad", nameHi: "हैदराबाद" },
  { id: "jaipur", name: "Jaipur", nameHi: "जयपुर" },
  { id: "pune", name: "Pune", nameHi: "पुणे" },
];

/** Wide cinematic hero backdrops for each booking-bar event / occasion type.
 *  Curated for the Bhojpatra brand — warm golden feasts, mithai, and elegant
 *  celebration spreads (never cold / off-brand stock). */
export const heroEventImages: Record<string, string> = {
  wedding: img("photo-1414235077428-338989a2e8c0", 2000),
  engagement: img("photo-1519671482749-fd09be7ccebf", 2000),
  tilak: img("photo-1631452180519-c014fe946bc7", 2000),
  haldi: img("photo-1606491956689-2ea866880c84", 2000),
  mehndi: img("photo-1546069901-ba9599a7e63c", 2000),
  reception: img("photo-1565557623262-b51c2513a641", 2000),
  birthday: img("photo-1530103862676-de8c9debad1d", 2000),
  corporate: img("photo-1517248135467-4c7edcad34c4", 2000),
};

/** Wide cinematic hero backdrops for each serviceable city / location.
 *  Verified Unsplash ids only — each city gets a distinct, on-brand feast /
 *  celebration image until an admin uploads a city-specific photo. */
export const heroLocationImages: Record<string, string> = {
  lucknow: img("photo-1631452180519-c014fe946bc7", 2000),
  delhi: img("photo-1565557623262-b51c2513a641", 2000),
  mumbai: img("photo-1414235077428-338989a2e8c0", 2000),
  bengaluru: img("photo-1517248135467-4c7edcad34c4", 2000),
  kolkata: img("photo-1606491956689-2ea866880c84", 2000),
  hyderabad: img("photo-1563379091339-03b21ab4a4f8", 2000),
  jaipur: img("photo-1519225421980-715cb0215aed", 2000),
  pune: img("photo-1546069901-ba9599a7e63c", 2000),
};

export const categories: Category[] = [
  { id: "caterers", name: "Caterers", nameHi: "केटरर्स", icon: "bowl", image: img("photo-1599487488170-d11ec9c172f0", 500) },
  { id: "live-counters", name: "Live Counters", nameHi: "लाइव काउंटर", icon: "chef", image: img("photo-1565895405227-31cffbe0cf86", 500) },
  { id: "chaat", name: "Chaat Experts", nameHi: "चाट एक्सपर्ट", icon: "bowl", image: img("photo-1601050690597-df0568f70950", 500) },
  { id: "sweets", name: "Sweet Specialists", nameHi: "मिठाई स्पेशलिस्ट", icon: "mithai", image: img("photo-1631452180519-c014fe946bc7", 500) },
  { id: "beverages", name: "Beverage Partners", nameHi: "बेवरेज पार्टनर", icon: "glass", image: img("photo-1437418747212-8d9709afab22", 500) },
  { id: "decor", name: "Decor & More", nameHi: "सजावट और बहुत कुछ", icon: "sparkle", image: img("photo-1519225421980-715cb0215aed", 500) },
];

export const packages: PackageTier[] = [
  {
    id: "silver",
    name: "Silver",
    nameHi: "सिल्वर",
    price: "₹799",
    unit: "/ Plate",
    unitHi: "/ प्लेट",
    tagline: "Fixed Menu",
    taglineHi: "फिक्स्ड मेन्यू",
    differentiator: ["One Brand", "Fixed Menu", "Small Functions"],
    differentiatorHi: ["एक ब्रांड", "फिक्स्ड मेन्यू", "छोटे समारोह"],
    pax: "10 – 300 Guests",
    paxHi: "10 – 300 मेहमान",
    bestFor: "Birthdays · Pujas · Family Gatherings",
    bestForHi: "जन्मदिन · पूजा · पारिवारिक समारोह",
    minPax: 10,
    maxPax: 300,
    image: "/landing/catering/menu_thali.jpg",
    features: [
      { label: "Welcome Drink", labelHi: "वेलकम ड्रिंक" },
      { label: "2 Starters", labelHi: "2 स्टार्टर" },
      { label: "Fixed Main Course Menu", labelHi: "फिक्स्ड मेन कोर्स मेन्यू", heading: true },
      {
        label:
          "1 Paneer Delicacy, Dry Veg, Dal, Chawal, Raita, Salad, Papad, Achar, Puri / Naan",
        labelHi:
          "1 पनीर व्यंजन, ड्राय वेज, दाल, चावल, रायता, सलाद, पापड़, अचार, पूरी / नान",
      },
      { label: "1 Sweet", labelHi: "1 मिठाई", standalone: true },
    ],
    footnote: ["Verified vendors from your city — a fixed menu served by one verified vendor."],
    footnoteHi: ["आपके शहर के वेरिफाइड वेंडर — एक वेरिफाइड वेंडर द्वारा परोसा गया फिक्स्ड मेन्यू।"],
  },
  {
    id: "gold",
    name: "Gold",
    nameHi: "गोल्ड",
    price: "₹1199",
    unit: "/ Plate",
    unitHi: "/ प्लेट",
    popular: true,
    tagline: "Popular Choice",
    taglineHi: "लोकप्रिय विकल्प",
    differentiator: [
      "Multiple City Brands",
      "Mix & Match for every category",
      "Weddings & Celebrations",
    ],
    differentiatorHi: [
      "शहर के कई ब्रांड",
      "हर कैटेगरी में मिक्स एंड मैच",
      "शादी और जश्न",
    ],
    pax: "150 – 10,000 Guests",
    paxHi: "150 – 10,000 मेहमान",
    bestFor: "Weddings · Receptions · Engagements",
    bestForHi: "शादी · रिसेप्शन · सगाई",
    minPax: 150,
    maxPax: 10_000,
    image: "/landing/catering/svc_buffet.jpg",
    features: [
      { label: "Welcome Drink", labelHi: "वेलकम ड्रिंक" },
      { label: "5 Starters (Pick Any)", labelHi: "5 स्टार्टर (कोई भी चुनें)", heading: true },
      { label: "3 Live Stalls (Pick Any)", labelHi: "3 लाइव स्टॉल (कोई भी चुनें)" },
      { label: "Chaat (Pick Any)", labelHi: "चाट (कोई भी चुनें)", heading: true },
      { label: "Chinese (Pick Any)", labelHi: "चाइनीज़ (कोई भी चुनें)" },
      { label: "South Indian (Pick Any)", labelHi: "साउथ इंडियन (कोई भी चुनें)", standalone: true },
      { label: "Main Course (Pick Any)", labelHi: "मेन कोर्स (कोई भी चुनें)", standalone: true },
      { label: "Sweet Stall (Pick Any)", labelHi: "स्वीट स्टॉल (कोई भी चुनें)", standalone: true },
    ],
    // Gold's card is the fullest (longest menu + the widest differentiator),
    // so this note has room for ONE line on the parchment — keep it short or
    // it clips below the scroll's bottom roll.
    footnote: ["Your city's best — one best vendor per category."],
    footnoteHi: ["आपके शहर के बेहतरीन — हर कैटेगरी में एक बेस्ट वेंडर।"],
  },
  {
    id: "platinum",
    name: "Platinum",
    nameHi: "प्लैटिनम",
    price: "₹1599",
    unit: "/ Plate",
    unitHi: "/ प्लेट",
    tagline: "Premium Experience",
    taglineHi: "प्रीमियम अनुभव",
    differentiator: [
      "Premium & Iconic Brands",
      "No Selection Limits",
      "Ultimate Freedom",
    ],
    differentiatorHi: [
      "प्रीमियम और आइकॉनिक ब्रांड",
      "चयन की कोई सीमा नहीं",
      "पूरी आज़ादी",
    ],
    pax: "10 – 50,000 Guests",
    paxHi: "10 – 50,000 मेहमान",
    bestFor: "Grand Weddings · Galas · VIP Events",
    bestForHi: "भव्य शादियाँ · गाला · वीआईपी इवेंट",
    minPax: 10,
    maxPax: 50_000,
    image: "/landing/catering/svc_full.jpg",
    features: [
      { label: "Welcome Drink", labelHi: "वेलकम ड्रिंक" },
      { label: "Premium Starters (Pick Any)", labelHi: "प्रीमियम स्टार्टर (कोई भी चुनें)" },
      { label: "Live Stalls (Pick Any)", labelHi: "लाइव स्टॉल (कोई भी चुनें)" },
      { label: "Chaat (Pick Any)", labelHi: "चाट (कोई भी चुनें)" },
      { label: "Main Course (Pick Any)", labelHi: "मेन कोर्स (कोई भी चुनें)" },
      { label: "Sweet Stall (Pick Any)", labelHi: "स्वीट स्टॉल (कोई भी चुनें)" },
      { label: "Premium Famous Vendors", labelHi: "प्रीमियम मशहूर वेंडर" },
    ],
    footnote: ["Iconic vendors from across India — multiple iconic vendors in every category."],
    footnoteHi: ["पूरे भारत के आइकॉनिक वेंडर — हर कैटेगरी में कई आइकॉनिक वेंडर।"],
  },
  {
    id: "custom",
    name: "Single Stall",
    nameHi: "सिंगल स्टॉल",
    // A stall sells at its own per-plate rate, so there's no single headline
    // number here the way Silver/Gold/Platinum have one — the stall's rate is
    // shown once a guest picks it.
    price: "Stall Price",
    unit: "/ Plate",
    unitHi: "/ प्लेट",
    tagline: "One Stall · One Verified Vendor",
    taglineHi: "एक स्टॉल · एक वेरिफाइड वेंडर",
    differentiator: [
      "One Verified City Brand",
      "Fixed Menu",
      "Any Occasion",
    ],
    differentiatorHi: [
      "शहर का एक वेरिफाइड ब्रांड",
      "फिक्स्ड मेन्यू",
      "कोई भी अवसर",
    ],
    bestFor: "Any Occasion, One Trusted Stall",
    bestForHi: "कोई भी अवसर, एक भरोसेमंद स्टॉल",
    image: "/landing/catering/svc_live.jpg",
    // The stall's own set spread — every dish on it is served, so nothing here
    // promises dish-by-dish customisation (`menuType: "fixed"` is the platform
    // default every stall falls back to).
    features: [
      { label: "Single Stall · Single Verified Vendor", labelHi: "सिंगल स्टॉल · एक वेरिफाइड वेंडर" },
      { label: "Fixed Set Menu — Every Dish Served", labelHi: "फिक्स्ड सेट मेन्यू — हर व्यंजन परोसा जाएगा", heading: true },
      {
        label: "Welcome Drink, Starters, Main Course & Sweet — as the stall serves them",
        labelHi: "वेलकम ड्रिंक, स्टार्टर, मेन कोर्स और मिठाई — जैसे स्टॉल परोसता है",
      },
      { label: "Add Live Counters & Extras", labelHi: "लाइव काउंटर और एक्स्ट्रा जोड़ें", standalone: true },
      { label: "One Flat Per-Plate Price", labelHi: "एक फ्लैट प्रति-प्लेट कीमत" },
    ],
    footnote: ["Verified vendors from your city — a fixed menu served by one verified vendor."],
    footnoteHi: ["आपके शहर के वेरिफाइड वेंडर — एक वेरिफाइड वेंडर द्वारा परोसा गया फिक्स्ड मेन्यू।"],
  },
];

export const specialists: Specialist[] = [
  {
    id: "tuesday-chaat",
    name: "Tuesday Chaat Corner",
    rating: 4.7,
    reviews: 150,
    location: "Lucknow",
    priceFrom: "₹780",
    image: img("photo-1601050690597-df0568f70950", 200),
  },
  {
    id: "royal-chaat",
    name: "Royal Chaat House",
    rating: 4.9,
    reviews: 195,
    location: "Lucknow",
    priceFrom: "₹890",
    image: img("photo-1606471191009-63994c53433b", 200),
  },
  {
    id: "lucknow-chaat",
    name: "Lucknow Chaat Bhandar",
    rating: 4.8,
    reviews: 142,
    location: "Lucknow",
    priceFrom: "₹760",
    image: img("photo-1567188040759-fb8a883dc6d8", 200),
  },
  {
    id: "aradh-chaat",
    name: "Aradh Chat Point",
    rating: 4.6,
    reviews: 118,
    location: "Lucknow",
    priceFrom: "₹720",
    image: img("photo-1606491956689-2ea866880c84", 200),
  },
];

/**
 * Bookable venues grouped by city + locality. `city` references an id in
 * `cities`; `location` is the neighbourhood used by the venue page filters.
 */
export const venues: Venue[] = [
  {
    id: "ambassador-banquet",
    name: "Ambassador Banquet Hall",
    city: "lucknow",
    location: "Gomti Nagar",
    type: "Banquet Hall",
    capacity: "300–600 Guests",
    priceFrom: "₹85,000",
    rating: 4.8,
    reviews: 212,
    image: img("photo-1519167758481-83f550bb49b3", 600),
  },
  {
    id: "awadh-greens",
    name: "Awadh Greens Lawn",
    city: "lucknow",
    location: "Hazratganj",
    type: "Open Lawn",
    capacity: "500–1200 Guests",
    priceFrom: "₹1,20,000",
    rating: 4.7,
    reviews: 168,
    image: img("photo-1464366400600-7168b8af9bc3", 600),
  },
  {
    id: "nawab-mahal",
    name: "Nawab Mahal Convention",
    city: "lucknow",
    location: "Aliganj",
    type: "Convention Center",
    capacity: "800–2000 Guests",
    priceFrom: "₹2,40,000",
    rating: 4.9,
    reviews: 254,
    image: img("photo-1469371670807-013ccf25f16a", 600),
  },
  {
    id: "imperial-grand",
    name: "Imperial Grand Ballroom",
    city: "delhi",
    location: "Connaught Place",
    type: "Hotel Ballroom",
    capacity: "200–500 Guests",
    priceFrom: "₹1,80,000",
    rating: 4.8,
    reviews: 301,
    image: img("photo-1542314831-068cd1dbfeeb", 600),
  },
  {
    id: "saket-palms",
    name: "Saket Palms Resort",
    city: "delhi",
    location: "Saket",
    type: "Resort",
    capacity: "400–900 Guests",
    priceFrom: "₹2,10,000",
    rating: 4.6,
    reviews: 142,
    image: img("photo-1571896349842-33c89424de2d", 600),
  },
  {
    id: "dwarka-celebrations",
    name: "Dwarka Celebrations",
    city: "delhi",
    location: "Dwarka",
    type: "Banquet Hall",
    capacity: "250–700 Guests",
    priceFrom: "₹95,000",
    rating: 4.5,
    reviews: 118,
    image: img("photo-1505373877841-8d25f7d46678", 600),
  },
  {
    id: "marine-bay",
    name: "Marine Bay Banquets",
    city: "mumbai",
    location: "Bandra",
    type: "Banquet Hall",
    capacity: "300–650 Guests",
    priceFrom: "₹2,50,000",
    rating: 4.9,
    reviews: 276,
    image: img("photo-1519225421980-715cb0215aed", 600),
  },
  {
    id: "powai-lakeside",
    name: "Powai Lakeside Lawn",
    city: "mumbai",
    location: "Powai",
    type: "Open Lawn",
    capacity: "500–1500 Guests",
    priceFrom: "₹3,20,000",
    rating: 4.7,
    reviews: 189,
    image: img("photo-1464366400600-7168b8af9bc3", 600),
  },
  {
    id: "andheri-grand",
    name: "Andheri Grand Hotel",
    city: "mumbai",
    location: "Andheri",
    type: "Hotel Ballroom",
    capacity: "200–450 Guests",
    priceFrom: "₹1,95,000",
    rating: 4.6,
    reviews: 154,
    image: img("photo-1566073771259-6a8506099945", 600),
  },
  {
    id: "indiranagar-courtyard",
    name: "Indiranagar Courtyard",
    city: "bengaluru",
    location: "Indiranagar",
    type: "Banquet Hall",
    capacity: "200–500 Guests",
    priceFrom: "₹1,40,000",
    rating: 4.7,
    reviews: 167,
    image: img("photo-1522413452208-996ff3f3e740", 600),
  },
  {
    id: "whitefield-gardens",
    name: "Whitefield Garden Resort",
    city: "bengaluru",
    location: "Whitefield",
    type: "Resort",
    capacity: "400–1000 Guests",
    priceFrom: "₹2,30,000",
    rating: 4.8,
    reviews: 198,
    image: img("photo-1571896349842-33c89424de2d", 600),
  },
  {
    id: "rambagh-heritage",
    name: "Rambagh Heritage Haveli",
    city: "jaipur",
    location: "Civil Lines",
    type: "Heritage Venue",
    capacity: "300–800 Guests",
    priceFrom: "₹2,80,000",
    rating: 4.9,
    reviews: 233,
    image: img("photo-1511795409834-ef04bbd61622", 600),
  },
  {
    id: "amer-fort-lawns",
    name: "Amer Fort View Lawns",
    city: "jaipur",
    location: "Amer",
    type: "Open Lawn",
    capacity: "600–1800 Guests",
    priceFrom: "₹3,50,000",
    rating: 4.8,
    reviews: 176,
    image: img("photo-1464366400600-7168b8af9bc3", 600),
  },
  {
    id: "koregaon-banquets",
    name: "Koregaon Park Banquets",
    city: "pune",
    location: "Koregaon Park",
    type: "Banquet Hall",
    capacity: "250–600 Guests",
    priceFrom: "₹1,30,000",
    rating: 4.6,
    reviews: 144,
    image: img("photo-1519167758481-83f550bb49b3", 600),
  },
];

export const specialistTabs: string[] = [
  "Chaat",
  "Chinese",
  "Main Course",
  "Sweet Stall",
  "Live Counter",
];

export const whyChoose: ValueProp[] = [
  {
    title: "Best Specialists",
    description: "Curated & verified for you.",
    icon: "chef",
  },
  {
    title: "Transparent Pricing",
    description: "What you see is what you pay.",
    icon: "wallet",
  },
  {
    title: "Compare & Choose",
    description: "Compare menus & choose the best.",
    icon: "scale",
  },
  {
    title: "Easy Booking",
    description: "Simple process, instant confirmation.",
    icon: "check",
  },
  {
    title: "End to End Support",
    description: "We're with you at every step.",
    icon: "people",
  },
];

export interface Testimonial {
  id: string;
  name: string;
  role: string; // occasion / context, e.g. "Wedding · Lucknow"
  roleHi: string;
  quote: string;
  quoteHi: string;
  rating: number;
  avatar: string;
}

export const testimonials: Testimonial[] = [
  {
    id: "t-1",
    name: "Ananya Sharma",
    role: "Wedding · Lucknow",
    roleHi: "शादी · लखनऊ",
    quote:
      "Bhojpatra made catering for our 600-guest wedding effortless. The live counters were the talk of the night and every dish arrived exactly on time.",
    quoteHi:
      "भोजपत्र ने हमारी 600 मेहमानों की शादी की कैटरिंग को बेहद आसान बना दिया। लाइव काउंटर रात की जान थे और हर व्यंजन बिल्कुल समय पर आया।",
    rating: 5,
    avatar: "/avatars/t-1.jpg",
  },
  {
    id: "t-2",
    name: "Rohit Mehta",
    role: "Corporate Gala · Delhi",
    roleHi: "कॉर्पोरेट गाला · दिल्ली",
    quote:
      "Transparent pricing and zero surprises. I compared three caterers in minutes and booked the best one for our annual gala without a single call.",
    quoteHi:
      "पारदर्शी कीमत और कोई छिपी बात नहीं। मैंने मिनटों में तीन कैटरर की तुलना की और बिना एक भी कॉल किए हमारे सालाना गाला के लिए सबसे अच्छा बुक किया।",
    rating: 5,
    avatar: "/avatars/t-2.jpg",
  },
  {
    id: "t-3",
    name: "Priya Nair",
    role: "Anniversary · Mumbai",
    roleHi: "एनिवर्सरी · मुंबई",
    quote:
      "The team helped us design a fully vegetarian menu that everyone loved. Support was warm and responsive from first click to the final bite.",
    quoteHi:
      "टीम ने हमें पूरी तरह शाकाहारी मेन्यू बनाने में मदद की जो सबको पसंद आया। पहले क्लिक से आखिरी निवाले तक सहयोग गर्मजोशी भरा और तत्पर रहा।",
    rating: 5,
    avatar: "/avatars/t-3.jpg",
  },
  {
    id: "t-4",
    name: "Vikram Singh",
    role: "Diwali Party · Jaipur",
    roleHi: "दिवाली पार्टी · जयपुर",
    quote:
      "Booking was genuinely a five-minute job and the sweet stall was outstanding. We'll never go back to chasing caterers over the phone.",
    quoteHi:
      "बुकिंग वाकई पाँच मिनट का काम था और मिठाई स्टॉल लाजवाब था। अब हम कभी फ़ोन पर केटरर्स के पीछे नहीं भागेंगे।",
    rating: 5,
    avatar: "/avatars/t-4.jpg",
  },
  {
    id: "t-5",
    name: "Sneha Reddy",
    role: "Birthday · Hyderabad",
    roleHi: "बर्थडे · हैदराबाद",
    quote:
      "Loved being able to read real reviews before choosing. Our caterer nailed the South Indian spread and the kids' dessert counter was a hit.",
    quoteHi:
      "चुनने से पहले असली समीक्षाएं पढ़ पाना बहुत अच्छा लगा। हमारे कैटरर ने साउथ इंडियन स्प्रेड शानदार बनाया और बच्चों का डेज़र्ट काउंटर हिट रहा।",
    rating: 5,
    avatar: "/avatars/t-5.jpg",
  },
  {
    id: "t-6",
    name: "Arjun Kapoor",
    role: "Engagement · Pune",
    roleHi: "सगाई · पुणे",
    quote:
      "End-to-end help is real here. They took care of all the caterers for us, so we could actually enjoy our own engagement. Highly recommend.",
    quoteHi:
      "यहाँ शुरू से अंत तक की मदद असली है। उन्होंने कैटरर का सारा तालमेल संभाला ताकि हम अपनी सगाई का असल में आनंद ले सकें। ज़रूर सुझाऊंगा।",
    rating: 5,
    avatar: "/avatars/t-6.jpg",
  },
];

export interface DropdownItem {
  title: string;
  titleHi: string;
  subtitle: string;
  subtitleHi: string;
  href: string;
  iconKey: string;
}

export const partnerOptions: DropdownItem[] = [
  {
    title: "As a Vendor",
    titleHi: "वेंडर के रूप में",
    subtitle: "For Work",
    subtitleHi: "काम के लिए",
    href: "/vendor/register",
    iconKey: "vendor",
  },
  {
    title: "As an Event Planner",
    titleHi: "इवेंट प्लानर के रूप में",
    subtitle: "For Refer Business",
    subtitleHi: "बिज़नेस रेफर करने के लिए",
    href: "/signup?type=partner&role=planner",
    iconKey: "planner",
  },
  {
    title: "As an Individual",
    titleHi: "व्यक्ति के रूप में",
    subtitle: "For Refer Business",
    subtitleHi: "बिज़नेस रेफर करने के लिए",
    href: "/signup?type=partner&role=individual",
    iconKey: "individual",
  },
  {
    title: "As a Venue Owner",
    titleHi: "वेन्यू मालिक के रूप में",
    subtitle: "List & manage your venues",
    subtitleHi: "अपने वेन्यू लिस्ट व प्रबंधित करें",
    href: "/signup?type=partner&role=venue",
    iconKey: "venue",
  },
];

export const navLinks: {
  label: string;
  labelHi: string;
  href: string;
  hasDropdown?: boolean;
  items?: DropdownItem[];
}[] = [
  { label: "Caterers", labelHi: "कैटरर", href: "/vendors" },
  { label: "Venues", labelHi: "वेन्यू", href: "/venues" },
  { label: "Partner With Us", labelHi: "हमारे साथ जुड़ें", href: "/partner", hasDropdown: true, items: partnerOptions },
];

/**
 * Header nav: Home plus the four service areas, each with a drop-down of
 * sub-options. Clicking a heading opens that area's landing page; the
 * drop-down items go straight to the working pages.
 */
export const headerNavLinks: typeof navLinks = [
  { label: "Home", labelHi: "होम", href: "/" },
  {
    label: "Catering",
    labelHi: "कैटरिंग",
    href: "/catering",
    hasDropdown: true,
    items: [
      { title: "Explore Caterers", titleHi: "कैटरर देखें", subtitle: "Browse, compare and book", subtitleHi: "देखें, तुलना करें और बुक करें", href: "/vendors", iconKey: "caterers" },
      { title: "Plan a Feast", titleHi: "भोज प्लान करें", subtitle: "Multi-brand feast booking", subtitleHi: "मल्टी-ब्रांड भोज बुकिंग", href: "/book", iconKey: "feast" },
      { title: "Single Food Stall", titleHi: "सिंगल फूड स्टॉल", subtitle: "One stall, one trusted brand", subtitleHi: "एक स्टॉल, एक भरोसेमंद ब्रांड", href: "/book/stall", iconKey: "stall" },
      // "Catering Packages" (Silver / Gold / Platinum) dropped — it duplicated
      // Plan a Feast, which opens on that same package step.
      { title: "All Services", titleHi: "सभी सेवाएं", subtitle: "Everything in one place", subtitleHi: "सब कुछ एक जगह", href: "/services", iconKey: "essentials" },
    ],
  },
  {
    label: "Venues",
    labelHi: "वेन्यू",
    href: "/event-venues",
    hasDropdown: true,
    items: [
      { title: "Explore Venues", titleHi: "वेन्यू देखें", subtitle: "All venues near you", subtitleHi: "आपके पास के सभी वेन्यू", href: "/venues", iconKey: "venue" },
      { title: "Banquet Halls", titleHi: "बैंक्वेट हॉल", subtitle: "Indoor halls for every size", subtitleHi: "हर आकार के इनडोर हॉल", href: "/venues?q=Banquet%20Hall", iconKey: "hall" },
      { title: "Lawns & Gardens", titleHi: "लॉन और गार्डन", subtitle: "Open-air celebrations", subtitleHi: "खुले में उत्सव", href: "/venues?q=Open%20Lawn", iconKey: "lawn" },
      { title: "Resorts", titleHi: "रिज़ॉर्ट", subtitle: "Stay and celebrate", subtitleHi: "ठहरें और जश्न मनाएं", href: "/venues?q=Resort", iconKey: "resort" },
    ],
  },
  {
    label: "Baina & Gifts",
    labelHi: "बैना और गिफ्ट",
    href: "/baina-gifts",
    hasDropdown: true,
    items: [
      { title: "Baina Boxes", titleHi: "बैना बॉक्स", subtitle: "Traditional sweet boxes", subtitleHi: "पारंपरिक मिठाई के डिब्बे", href: "/baina-box", iconKey: "box" },
      { title: "Gift Hampers", titleHi: "गिफ्ट हैम्पर", subtitle: "Weddings, festivals and family", subtitleHi: "शादी, त्योहार और परिवार", href: "/baina-gifts", iconKey: "gift" },
      { title: "Bulk & Corporate", titleHi: "बल्क और कॉर्पोरेट", subtitle: "Large orders and enquiries", subtitleHi: "बड़े ऑर्डर और पूछताछ", href: "/contact?topic=baina", iconKey: "corporate" },
    ],
  },
  {
    label: "Essentials",
    labelHi: "ज़रूरी सेवाएं",
    href: "/event-essentials",
    hasDropdown: true,
    items: [
      { title: "Event Essentials", titleHi: "इवेंट ज़रूरतें", subtitle: "Tableware, rentals and counters", subtitleHi: "टेबलवेयर, रेंटल और काउंटर", href: "/event-essentials", iconKey: "essentials" },
      // Moved here from the Catering menu.
      { title: "Service Packages", titleHi: "सर्विस पैकेज", subtitle: "Serving crew & buffet setup", subtitleHi: "सर्विंग स्टाफ और बुफे सेटअप", href: "/service-packages", iconKey: "crew" },
    ],
  },
  // Partner menu: Caterers first, then short, plain role names.
  {
    label: "For Partners",
    labelHi: "पार्टनर के लिए",
    href: "/partners",
    hasDropdown: true,
    items: [
      { title: "Catering Vendor", titleHi: "कैटरिंग वेंडर", subtitle: "List your catering", subtitleHi: "अपनी कैटरिंग लिस्ट करें", href: "/vendor/register", iconKey: "vendor" },
      { title: "Venue Vendor", titleHi: "वेन्यू वेंडर", subtitle: "List your venue", subtitleHi: "अपना वेन्यू लिस्ट करें", href: "/signup?type=partner&role=venue", iconKey: "venue" },
      { title: "Event Planner", titleHi: "इवेंट प्लानर", subtitle: "Refer clients, earn", subtitleHi: "क्लाइंट रेफर करें, कमाएं", href: "/signup?type=partner&role=planner", iconKey: "planner" },
      { title: "Individual", titleHi: "व्यक्तिगत", subtitle: "Refer friends, earn", subtitleHi: "दोस्तों को रेफर करें, कमाएं", href: "/signup?type=partner&role=individual", iconKey: "individual" },
    ],
  },
];

/* ───────────────────────────────────────────────────────────────────────
   BOOKING FLOW DATA — cuisines, course-wise dishes, add-on counters,
   vendor comparison set, coupons. Powers the /book wizard & /vendors catalog.
   Bilingual (EN/HI) labels included per the brand's bilingual requirement.
   Swap with API/CMS data later.
─────────────────────────────────────────────────────────────────────── */

export interface Cuisine {
  id: string;
  name: string;
  nameHi: string;
  icon: string;
  image: string;
}

export const cuisines: Cuisine[] = [
  { id: "north-indian", name: "North Indian", nameHi: "नॉर्थ इंडियन", icon: "bowl", image: img("photo-1585937421612-70a008356fbe", 500) },
  { id: "south-indian", name: "South Indian", nameHi: "साउथ इंडियन", icon: "leaf", image: img("photo-1630383249896-424e482df921", 500) },
  { id: "chinese", name: "Chinese", nameHi: "चाइनीज़", icon: "noodles", image: img("photo-1585032226651-759b368d7246", 500) },
  { id: "continental", name: "Continental", nameHi: "कॉन्टिनेंटल", icon: "noodles", image: img("photo-1473093295043-cdd812d0e601", 500) },
  { id: "mughlai", name: "Mughlai", nameHi: "मुग़लई", icon: "flame", image: img("photo-1633945274405-b6c8069047b0", 500) },
  { id: "punjabi", name: "Punjabi", nameHi: "पंजाबी", icon: "bowl", image: img("photo-1601050690597-df0568f70950", 500) },
  { id: "bengali", name: "Bengali", nameHi: "बंगाली", icon: "bowl", image: img("photo-1565557623262-b51c2513a641", 500) },
];

export type DietType = "veg" | "non-veg";

export interface Dish {
  id: string;
  name: string;
  cuisineId: string;
  diet: DietType;
}

export interface MenuCourse {
  id: string;
  name: string;
  nameHi: string;
  /** Suggested number of selections for this course. */
  suggested: number;
  dishes: Dish[];
}

export const menuCourses: MenuCourse[] = [
  {
    id: "welcome",
    name: "Welcome Drinks",
    nameHi: "वेलकम ड्रिंक्स",
    suggested: 1,
    dishes: [
      { id: "w-jaljeera", name: "Masala Jaljeera", cuisineId: "north-indian", diet: "veg" },
      { id: "w-aampanna", name: "Aam Panna", cuisineId: "north-indian", diet: "veg" },
      { id: "w-coconut", name: "Tender Coconut Cooler", cuisineId: "south-indian", diet: "veg" },
      { id: "w-rose", name: "Rose Sharbat", cuisineId: "mughlai", diet: "veg" },
    ],
  },
  {
    id: "starters",
    name: "Starters",
    nameHi: "स्टार्टर",
    suggested: 4,
    dishes: [
      { id: "s-paneer-tikka", name: "Paneer Tikka", cuisineId: "punjabi", diet: "veg" },
      { id: "s-hara-kebab", name: "Hara Bhara Kebab", cuisineId: "north-indian", diet: "veg" },
      { id: "s-gobi", name: "Chilli Gobi", cuisineId: "chinese", diet: "veg" },
      { id: "s-spring-roll", name: "Veg Spring Roll", cuisineId: "chinese", diet: "veg" },
      { id: "s-seekh", name: "Mutton Seekh Kebab", cuisineId: "mughlai", diet: "non-veg" },
      { id: "s-chicken-tikka", name: "Chicken Tikka", cuisineId: "punjabi", diet: "non-veg" },
      { id: "s-fish-amritsari", name: "Amritsari Fish", cuisineId: "punjabi", diet: "non-veg" },
      { id: "s-prawn", name: "Golden Fried Prawns", cuisineId: "bengali", diet: "non-veg" },
    ],
  },
  {
    id: "main",
    name: "Main Course",
    nameHi: "मेन कोर्स",
    suggested: 5,
    dishes: [
      { id: "m-paneer-butter", name: "Paneer Butter Masala", cuisineId: "punjabi", diet: "veg" },
      { id: "m-dal-makhani", name: "Dal Makhani", cuisineId: "punjabi", diet: "veg" },
      { id: "m-veg-kofta", name: "Malai Kofta", cuisineId: "north-indian", diet: "veg" },
      { id: "m-sambar", name: "Sambar & Rasam", cuisineId: "south-indian", diet: "veg" },
      { id: "m-veg-manchurian", name: "Veg Manchurian", cuisineId: "chinese", diet: "veg" },
      { id: "m-butter-chicken", name: "Butter Chicken", cuisineId: "punjabi", diet: "non-veg" },
      { id: "m-mutton-rogan", name: "Mutton Rogan Josh", cuisineId: "mughlai", diet: "non-veg" },
      { id: "m-fish-curry", name: "Bengali Fish Curry", cuisineId: "bengali", diet: "non-veg" },
      { id: "m-chicken-chettinad", name: "Chicken Chettinad", cuisineId: "south-indian", diet: "non-veg" },
    ],
  },
  {
    id: "breads-rice",
    name: "Breads & Rice",
    nameHi: "ब्रेड और चावल",
    suggested: 3,
    dishes: [
      { id: "b-naan", name: "Assorted Naan", cuisineId: "punjabi", diet: "veg" },
      { id: "b-tandoori-roti", name: "Tandoori Roti", cuisineId: "north-indian", diet: "veg" },
      { id: "b-veg-biryani", name: "Veg Dum Biryani", cuisineId: "mughlai", diet: "veg" },
      { id: "b-jeera-rice", name: "Jeera Rice", cuisineId: "north-indian", diet: "veg" },
      { id: "b-mutton-biryani", name: "Mutton Dum Biryani", cuisineId: "mughlai", diet: "non-veg" },
      { id: "b-curd-rice", name: "Curd Rice", cuisineId: "south-indian", diet: "veg" },
    ],
  },
  {
    id: "desserts",
    name: "Desserts",
    nameHi: "मिठाई",
    suggested: 2,
    dishes: [
      { id: "d-gulab-jamun", name: "Gulab Jamun", cuisineId: "north-indian", diet: "veg" },
      { id: "d-rasgulla", name: "Rasgulla", cuisineId: "bengali", diet: "veg" },
      { id: "d-gajar-halwa", name: "Gajar Ka Halwa", cuisineId: "punjabi", diet: "veg" },
      { id: "d-payasam", name: "Payasam", cuisineId: "south-indian", diet: "veg" },
      { id: "d-icecream", name: "Kulfi Falooda", cuisineId: "mughlai", diet: "veg" },
    ],
  },
];

/** Add-on grouping used by the richer tier filter (Gold/Platinum) on the extras
 *  step: live food/beverage counters vs whole-event services (staff, tableware,
 *  decor). */
export type AddOnCategory = "counter" | "service";

export interface AddOn {
  id: string;
  name: string;
  nameHi: string;
  description: string;
  /** Price in ₹ — per plate when perPlate, else a flat charge. */
  price: number;
  perPlate: boolean;
  icon: string;
  /** Counter photo shown on the extras step card. */
  image: string;
  /** Extra search aliases — matched by the add-on search box, not shown in UI. */
  keywords?: string[];
  /** Which filter group it belongs to (defaults to a live counter when unset). */
  category?: AddOnCategory;
}

export const addOns: AddOn[] = [
  { id: "pan", name: "Pan Counter", nameHi: "पान काउंटर", description: "Live paan with assorted fillings.", price: 40, perPlate: true, icon: "leaf", image: img("photo-1606491956689-2ea866880c84", 600), keywords: ["paan", "betel", "mouth freshener", "meetha"] },
  { id: "chaat", name: "Chaat Station", nameHi: "चाट स्टेशन", description: "Golgappa, tikki & papdi chaat, live.", price: 60, perPlate: true, icon: "bowl", image: "/landing/catering/lc_chaat.jpg", keywords: ["gol gappe", "golgappa", "pani puri", "puchka", "tikki", "papdi", "street food"] },
  { id: "live", name: "Live Counters", nameHi: "लाइव काउंटर", description: "Dosa, pasta & tandoor made fresh.", price: 90, perPlate: true, icon: "chef", image: img("photo-1567188040759-fb8a883dc6d8", 600), keywords: ["dosa", "pasta", "tandoor", "south indian", "grill"] },
  { id: "pizza", name: "Pizza Counter", nameHi: "पिज़्ज़ा काउंटर", description: "Wood-fired pizzas tossed & baked live.", price: 120, perPlate: true, icon: "flame", image: img("photo-1513104890138-7c749659a591", 600), keywords: ["pizza", "margherita", "italian", "cheese"] },
  { id: "momo", name: "Momo Counter", nameHi: "मोमो काउंटर", description: "Steamed & fried momos with spicy chutney.", price: 70, perPlate: true, icon: "dosa", image: "/landing/catering/lc_chinese.jpg", keywords: ["momo", "dumpling", "dimsum", "steamed"] },
  { id: "noodle", name: "Chinese Wok", nameHi: "चाइनीज़ वॉक", description: "Hakka noodles & Manchurian from the wok.", price: 85, perPlate: true, icon: "noodles", image: img("photo-1585032226651-759b368d7246", 600), keywords: ["chinese", "noodles", "hakka", "manchurian", "wok", "schezwan"] },
  { id: "waffle", name: "Waffle & Pancake Bar", nameHi: "वॉफल और पैनकेक बार", description: "Fresh waffles & pancakes with toppings.", price: 80, perPlate: true, icon: "cupcake", image: "/landing/catering/lc_waffles.jpg", keywords: ["waffle", "pancake", "nutella", "dessert", "brunch"] },
  { id: "dessert", name: "Dessert Counter", nameHi: "डेज़र्ट काउंटर", description: "Live jalebi, ice-cream & more.", price: 70, perPlate: true, icon: "cupcake", image: "/landing/catering/lc_jalebi.jpg", keywords: ["jalebi", "ice cream", "kulfi", "sweets", "gulab jamun", "mithai"] },
  { id: "hi-tea", name: "Hi-tea", nameHi: "हाई-टी", description: "Evening chai & nasta spread, served 4–6 PM.", price: 75, perPlate: true, icon: "cup", image: img("photo-1601050690597-df0568f70950", 600), keywords: ["hi tea", "high tea", "chai", "tea", "nasta", "snacks", "samosa", "pakora", "evening"] },
  { id: "coffee", name: "Coffee & Chai Bar", nameHi: "कॉफ़ी और चाय बार", description: "Barista coffee, cutting chai & more.", price: 45, perPlate: true, icon: "cup", image: img("photo-1509042239860-f550ce710b93", 600), keywords: ["coffee", "chai", "tea", "barista", "cappuccino", "beverage"] },
  { id: "mocktail", name: "Mocktail & Juice Bar", nameHi: "मॉकटेल और जूस बार", description: "Fresh juices & mocktails, mixed live.", price: 65, perPlate: true, icon: "glass", image: img("photo-1544145945-f90425340c7e", 600), keywords: ["mocktail", "juice", "drinks", "beverage", "cooler", "lemonade"] },
  { id: "staff", name: "Service Staff", nameHi: "सर्विस स्टाफ", description: "Trained stewards in uniform.", price: 8000, perPlate: false, icon: "chef", image: "/landing/catering/svc_full.jpg", keywords: ["waiter", "steward", "server", "manpower"], category: "service" },
  { id: "tableware", name: "Premium Tableware", nameHi: "प्रीमियम टेबलवेयर", description: "Crockery, cutlery & glassware.", price: 25, perPlate: true, icon: "cutlery", image: "/landing/catering/svc_buffet.jpg", keywords: ["crockery", "cutlery", "glassware", "plates"], category: "service" },
  { id: "decor", name: "Decoration", nameHi: "सजावट", description: "Theme decor, florals & lighting.", price: 35000, perPlate: false, icon: "sparkle", image: img("photo-1519225421980-715cb0215aed", 600), keywords: ["decor", "flowers", "florals", "lighting", "theme", "stage"], category: "service" },
];

/** One line of a counter's set menu — a dish (with its veg / non-veg mark) on a
 *  live counter, or an inclusion on a service add-on (those carry no diet). */
export interface AddOnMenuItem {
  name: string;
  nameHi: string;
  /** Veg / non-veg mark, shown exactly as on the menu step. Counters only. */
  diet?: DietType;
}

/** Counter dishes — veg unless the third field says otherwise. */
const mkCounterMenu = (
  defs: [name: string, nameHi: string, diet?: DietType][],
): AddOnMenuItem[] =>
  defs.map(([name, nameHi, diet]) => ({ name, nameHi, diet: diet ?? "veg" }));

/** Service inclusions — what the add-on covers; no diet mark. */
const mkServiceMenu = (
  defs: [name: string, nameHi: string][],
): AddOnMenuItem[] => defs.map(([name, nameHi]) => ({ name, nameHi }));

/**
 * Every add-on's SET menu — what the guest actually gets when they add it. The
 * spread is fixed by the platform (a paan counter is a paan counter whoever
 * runs it); the vendor chosen on the extras step is who cooks it. Keyed by
 * `addOns[].id`; service add-ons list their inclusions instead of dishes.
 *
 * The extras step shows this docked under the chosen vendor, mirroring the menu
 * step's vendor → dishes pairing — except nothing here is selectable, since the
 * counter price already buys the whole list.
 */
export const addOnMenus: Record<string, AddOnMenuItem[]> = {
  pan: mkCounterMenu([
    ["Banarasi Meetha Paan", "बनारसी मीठा पान"],
    ["Chocolate Paan", "चॉकलेट पान"],
    ["Silver Warq Paan", "चाँदी वर्क पान"],
    ["Fire Paan", "फायर पान"],
    ["Saada Paan", "सादा पान"],
    ["Mukhwas & Saunf Tray", "मुखवास और सौंफ ट्रे"],
  ]),
  chaat: mkCounterMenu([
    ["Golgappa / Pani Puri", "गोलगप्पा / पानी पूरी"],
    ["Aloo Tikki Chaat", "आलू टिक्की चाट"],
    ["Papdi Chaat", "पापड़ी चाट"],
    ["Dahi Bhalla", "दही भल्ला"],
    ["Bhel Puri", "भेल पूरी"],
    ["Samosa Chaat", "समोसा चाट"],
  ]),
  live: mkCounterMenu([
    ["Masala Dosa", "मसाला डोसा"],
    ["Uttapam", "उत्तपम"],
    ["Penne in Pink Sauce", "पेने पिंक सॉस"],
    ["Tandoori Paneer Tikka", "तंदूरी पनीर टिक्का"],
    ["Chicken Tikka", "चिकन टिक्का", "non-veg"],
    ["Tandoori Roti Basket", "तंदूरी रोटी बास्केट"],
  ]),
  pizza: mkCounterMenu([
    ["Margherita", "मार्गेरिटा"],
    ["Farmhouse Veg", "फार्महाउस वेज"],
    ["Paneer Tikka Pizza", "पनीर टिक्का पिज़्ज़ा"],
    ["Chicken Peri-Peri Pizza", "चिकन पेरी-पेरी पिज़्ज़ा", "non-veg"],
    ["Garlic Bread Sticks", "गार्लिक ब्रेड स्टिक्स"],
    ["Wood-fired Calzone", "वुड-फायर्ड काल्ज़ोन"],
  ]),
  momo: mkCounterMenu([
    ["Steamed Veg Momo", "स्टीम्ड वेज मोमो"],
    ["Fried Veg Momo", "फ्राइड वेज मोमो"],
    ["Paneer Momo", "पनीर मोमो"],
    ["Chicken Momo", "चिकन मोमो", "non-veg"],
    ["Tandoori Momo", "तंदूरी मोमो"],
    ["Schezwan Chutney & Broth", "श्ज़वान चटनी और सूप"],
  ]),
  noodle: mkCounterMenu([
    ["Hakka Noodles", "हक्का नूडल्स"],
    ["Schezwan Fried Rice", "श्ज़वान फ्राइड राइस"],
    ["Veg Manchurian", "वेज मंचूरियन"],
    ["Chilli Paneer", "चिली पनीर"],
    ["Chilli Chicken", "चिली चिकन", "non-veg"],
    ["Honey Chilli Potato", "हनी चिली पोटैटो"],
  ]),
  waffle: mkCounterMenu([
    ["Belgian Waffle", "बेल्जियन वॉफल"],
    ["Nutella Waffle", "नुटेला वॉफल"],
    ["Butter & Maple Pancakes", "बटर और मेपल पैनकेक"],
    ["Choco Chip Pancakes", "चोको चिप पैनकेक"],
    ["Fresh Fruit & Cream", "ताज़े फल और क्रीम"],
    ["Toppings Bar", "टॉपिंग्स बार"],
  ]),
  dessert: mkCounterMenu([
    ["Live Jalebi with Rabri", "लाइव जलेबी विद रबड़ी"],
    ["Gulab Jamun", "गुलाब जामुन"],
    ["Ice Cream (3 flavours)", "आइसक्रीम (3 फ्लेवर)"],
    ["Kulfi Falooda", "कुल्फी फालूदा"],
    ["Moong Dal Halwa", "मूंग दाल हलवा"],
    ["Assorted Mithai", "मिक्स मिठाई"],
  ]),
  "hi-tea": mkCounterMenu([
    ["Masala Chai & Filter Coffee", "मसाला चाय और फ़िल्टर कॉफ़ी"],
    ["Samosa", "समोसा"],
    ["Paneer Pakora", "पनीर पकोड़ा"],
    ["Veg Sandwich", "वेज सैंडविच"],
    ["Bread Pakora", "ब्रेड पकोड़ा"],
    ["Cookies & Cake Slice", "कुकीज़ और केक स्लाइस"],
  ]),
  coffee: mkCounterMenu([
    ["Cappuccino", "कैपेचीनो"],
    ["Cafe Latte", "कैफ़े लाटे"],
    ["Cold Coffee", "कोल्ड कॉफ़ी"],
    ["Cutting Chai", "कटिंग चाय"],
    ["Masala Chai", "मसाला चाय"],
    ["Hot Chocolate", "हॉट चॉकलेट"],
  ]),
  mocktail: mkCounterMenu([
    ["Virgin Mojito", "वर्जिन मोहितो"],
    ["Blue Lagoon", "ब्लू लगून"],
    ["Fresh Lime Soda", "फ्रेश लाइम सोडा"],
    ["Watermelon Cooler", "वॉटरमेलन कूलर"],
    ["Fresh Orange Juice", "ताज़ा संतरे का जूस"],
    ["Fruit Punch", "फ्रूट पंच"],
  ]),
  staff: mkServiceMenu([
    ["Uniformed stewards", "यूनिफ़ॉर्म में स्टीवर्ड"],
    ["Service captain on floor", "फ्लोर पर सर्विस कैप्टन"],
    ["Buffet & counter attendants", "बुफ़े और काउंटर अटेंडेंट"],
    ["Kitchen helpers", "किचन हेल्पर"],
    ["Setup & cleanup crew", "सेटअप और सफ़ाई टीम"],
  ]),
  tableware: mkServiceMenu([
    ["Ceramic dinner plates", "सेरामिक डिनर प्लेट"],
    ["Steel cutlery set", "स्टील कटलरी सेट"],
    ["Glassware & water tumblers", "ग्लासवेयर और पानी के गिलास"],
    ["Quarter plates & bowls", "क्वार्टर प्लेट और कटोरी"],
    ["Chafing dishes & serving spoons", "चेफ़िंग डिश और सर्विंग चम्मच"],
  ]),
  decor: mkServiceMenu([
    ["Theme backdrop & stage", "थीम बैकड्रॉप और स्टेज"],
    ["Fresh floral arrangements", "ताज़े फूलों की सजावट"],
    ["Table centrepieces", "टेबल सेंटरपीस"],
    ["Ambient & buffet lighting", "एम्बिएंट और बुफ़े लाइटिंग"],
    ["Entrance welcome setup", "एंट्रेंस वेलकम सेटअप"],
  ]),
};

/** The set menu for an add-on — empty when none is authored, so callers can
 *  render the block conditionally. */
export const addOnMenu = (id: string): AddOnMenuItem[] => addOnMenus[id] ?? [];

/**
 * Service package — the labour/coordination of actually running a feast (crew,
 * crockery, setup, stewarding, decor, coordination, cleanup) for the whole
 * event, priced per guest. Reproduced from the "Choose Your Service Package"
 * reference as four tiers (A–D). Rendered strictly in the four brand colours.
 *
 * This array is the seed fallback for the admin-managed `services` settings
 * singleton (`/api/admin/services`, `useServices`). The customer must pick one
 * in the wizard's dedicated service step; its price folds into the feast total.
 */
export interface ServicePackage {
  id: string;
  /** Short marker shown above the title, e.g. "Package A". */
  badge: string;
  name: string;
  nameHi: string;
  subtitle: string;
  subtitleHi: string;
  /** Emoji/glyph — the fallback when the package has no photo. */
  icon: string;
  /** Card photo; seeded tiers fall back to `servicePhoto` by id. */
  image?: string;
  /** ✓ checklist of what the tier covers. */
  includes: string[];
  /** ✗ list — only Package A carries these; empty otherwise. */
  notIncluded: string[];
  /** Occasions/events the tier suits best. */
  bestFor: string[];
  /** Per-guest floor (the honest "Starting from") — charged once wired in. */
  priceMin: number;
  /** Per-guest upper band, display only. */
  priceMax: number;
  /** true = per guest (× guests); false = flat feast fee. */
  perPlate: boolean;
  /** true = the upper band is open-ended → render a trailing "+". */
  openTop?: boolean;
  /**
   * Admin-set price table by head-count. When a band covers the order's guest
   * count its `price` replaces `priceMin` (per guest, or flat when
   * `perPlate` is false). Resolved by `serviceRate` in `@/lib/servicePricing`.
   */
  guestTiers?: ServiceGuestTier[];
}

/** One row of a service package's guest-count price table. */
export interface ServiceGuestTier {
  minGuests: number;
  /** null = open-ended ("500+"). */
  maxGuests: number | null;
  /** ₹ — per guest, or the flat fee when the package isn't per-guest. */
  price: number;
}

/** Default photo per seeded service tier — admin-stored copies of these
 *  packages predate `image`, so the picker resolves through here. */
const SERVICE_PHOTOS: Record<string, string> = {
  essential: img("photo-1555244162-803834f70033", 400),
  standard: img("photo-1414235077428-338989a2e8c0", 400),
  premium: img("photo-1519225421980-715cb0215aed", 400),
  ultra: img("photo-1511795409834-ef04bbd61622", 400),
};

export const servicePhoto = (pkg: Pick<ServicePackage, "id" | "image">): string | undefined =>
  pkg.image || SERVICE_PHOTOS[pkg.id];

export const servicePackages: ServicePackage[] = [
  {
    id: "essential",
    badge: "Package A",
    name: "Essential Service",
    nameHi: "एसेंशियल सर्विस",
    subtitle: "For Single Stall & Small Functions",
    subtitleHi: "सिंगल स्टॉल और छोटे आयोजनों के लिए",
    icon: "bowl",
    includes: [
      "Disposable Plates & Bowls",
      "Wooden Buffet Tables",
      "Plain Table Covers",
      "Drinking Water Bottles",
      "Basic Serving Staff",
      "Dustbins & Garbage Collection",
      "Basic Food Display",
    ],
    notIncluded: ["No LED Counter", "No Crockery", "No Decoration"],
    bestFor: [
      "Birthday Parties",
      "Office Parties",
      "Small Pujas",
      "House Functions",
    ],
    priceMin: 0,
    priceMax: 40,
    perPlate: true,
    guestTiers: [
      { minGuests: 50, maxGuests: 99, price: 299 },
      { minGuests: 100, maxGuests: 300, price: 199 },
    ],
  },
  {
    id: "standard",
    badge: "Package B",
    name: "Standard Service",
    nameHi: "स्टैंडर्ड सर्विस",
    subtitle: "For Silver & Gold Packages",
    subtitleHi: "सिल्वर और गोल्ड पैकेज के लिए",
    icon: "cutlery",
    includes: [
      "Everything in Package A",
      "Ceramic Crockery",
      "Steel Cutlery",
      "Designer LED Buffet Counters",
      "Uniformed Service Staff",
      "Drinking Water Bottles",
      "Food Labels",
      "Handwash Setup",
      "Buffet Decoration",
      "Buffet Lighting",
    ],
    notIncluded: [],
    bestFor: [
      "Engagements",
      "Anniversary",
      "Medium Size Functions",
      "Family Gatherings",
    ],
    priceMin: 80,
    priceMax: 120,
    perPlate: true,
  },
  {
    id: "premium",
    badge: "Package C",
    name: "Premium Service",
    nameHi: "प्रीमियम सर्विस",
    subtitle: "For Weddings & Receptions",
    subtitleHi: "शादियों और रिसेप्शन के लिए",
    icon: "crown",
    includes: [
      "Everything in Package B",
      "Premium Bone China Crockery",
      "Premium Glassware",
      "Luxury LED Counters",
      "Theme Buffet Decoration",
      "Professional Hospitality Team",
      "Live Counter Chefs",
      "Service Captain",
      "Welcome Beverage Service",
      "VIP Table Service",
      "Premium Table Linen",
      "Floral Decoration",
      "Hygiene Supervisor",
    ],
    notIncluded: [],
    bestFor: ["Weddings", "Receptions", "Large Gatherings", "Corporate Events"],
    priceMin: 180,
    priceMax: 300,
    perPlate: true,
  },
  {
    id: "ultra",
    badge: "Package D",
    name: "Ultra Luxury Experience",
    nameHi: "अल्ट्रा लक्ज़री एक्सपीरियंस",
    subtitle: "For Luxury Weddings & VIP Events",
    subtitleHi: "लक्ज़री शादियों और वीआईपी आयोजनों के लिए",
    icon: "gem",
    includes: [
      "Everything in Package C",
      "Imported Luxury Crockery",
      "Gold/Silver Finish Cutlery",
      "Designer Buffet Concepts",
      "Customized Live Counters",
      "Premium Floral Styling",
      "Butler Service",
      "Guest Hospitality Desk",
      "Valet Coordination",
      "Uniform Theme Staff",
      "Royal Welcome Team",
      "Mocktail Bar Setup",
      "Dessert Studio",
      "Chocolate Fountain",
      "Luxury Lounge Setup",
      "Scent & Ambience",
      "Event Hospitality Manager",
      "VIP Guest Handling Team",
      "Unlimited Premium Presentation",
    ],
    notIncluded: [],
    bestFor: [
      "Luxury Weddings",
      "Celebrity Events",
      "VIP Parties",
      "High Profile Gatherings",
    ],
    priceMin: 400,
    priceMax: 700,
    perPlate: true,
    openTop: true,
  },
];

export interface ComparisonVendor {
  id: string;
  name: string;
  tier: "Silver" | "Gold" | "Platinum";
  rating: number;
  reviews: number;
  location: string;
  speciality: string;
  /** Per-plate price for the customer's built menu. */
  perPlate: number;
  image: string;
  badges: string[];
}

/** Up to 5 verified vendors (Vendor A–E) presenting their take on the menu. */
export const comparisonVendors: ComparisonVendor[] = [
  { id: "v-a", name: "Awadhi Royal Caterers", tier: "Platinum", rating: 4.9, reviews: 412, location: "Lucknow", speciality: "Mughlai & Awadhi", perPlate: 1349, image: img("photo-1555939594-58d7cb561ad1", 300), badges: ["FSSAI Verified", "Top Rated"] },
  { id: "v-b", name: "Nawabi Dawat", tier: "Gold", rating: 4.8, reviews: 287, location: "Lucknow", speciality: "North Indian", perPlate: 1199, image: img("photo-1556910103-1c02745aae4d", 300), badges: ["FSSAI Verified"] },
  { id: "v-c", name: "Spice Symphony", tier: "Gold", rating: 4.7, reviews: 198, location: "Lucknow", speciality: "Multi-cuisine", perPlate: 1099, image: img("photo-1414235077428-338989a2e8c0", 300), badges: ["FSSAI Verified", "Budget Pick"] },
  { id: "v-d", name: "Ganga Caterers", tier: "Silver", rating: 4.6, reviews: 156, location: "Lucknow", speciality: "Pure Veg", perPlate: 949, image: "/landing/catering/menu_thali.jpg", badges: ["Pure Veg"] },
  { id: "v-e", name: "Tandoor Tales", tier: "Silver", rating: 4.5, reviews: 121, location: "Lucknow", speciality: "Punjabi & Tandoor", perPlate: 899, image: img("photo-1567188040759-fb8a883dc6d8", 300), badges: ["Budget Pick"] },
];

export interface Coupon {
  code: string;
  label: string;
  /** Percentage discount. */
  percent: number;
  /** Max discount cap in ₹. */
  cap: number;
}

export const coupons: Coupon[] = [
  { code: "BHOJ10", label: "10% off, up to ₹5,000", percent: 10, cap: 5000 },
  { code: "FIRSTFEAST", label: "15% off your first feast, up to ₹10,000", percent: 15, cap: 10000 },
  { code: "WEDDING25", label: "25% off weddings, up to ₹25,000", percent: 25, cap: 25000 },
];

export const guestPresets: number[] = [
  50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000,
];

/* ───────────────────────────────────────────────────────────────────────
   MENU BUILDER — per-category vendor + item selection powering the /book
   wizard's "Build Your Menu" step. For every category the customer first
   picks ONE specialist vendor (Step A), then chooses items from that
   vendor's own menu (Step B). The selected package decides how many items
   each category includes (see `packageCategoryItems`). Per-plate prices on a
   vendor are *additions* layered on top of the package's base plate price.
─────────────────────────────────────────────────────────────────────── */

export interface CategoryItem {
  id: string;
  name: string;
  diet: DietType;
  /** Dish thumbnail (live vendors upload these; seeds have none). */
  photo?: string;
  /** Per-delicacy price (₹) a Single Stall vendor sets for this dish — shown
   *  next to the dish in the Single Stall booking flow. Absent on seeds and on
   *  vendors that don't sell Single Stall (those courses price per-plate only). */
  price?: number;
  /** Feast bands this dish is served on, set by the caterer per dish. Absent —
   *  the default, and every seed — means every band they sell, so a menu that
   *  never touches this reads exactly as it always did. A dish listed for
   *  Platinum only never reaches a Silver guest's picker. Ignored off a band
   *  (Single Stall browses one stall's whole spread). */
  tiers?: ("Silver" | "Gold" | "Platinum")[];
}

export interface CategoryVendor {
  id: string;
  name: string;
  /** Verified GSTIN / PAN / FSSAI / Aadhaar last-4 for the checkout "Sold by"
   *  card. Live vendors with a Verified application only. */
  seller?: import("@/lib/sellerDetails").SellerDetails;
  /** GST the vendor charges on their food, in percent (18 / 5 / 0). Absent on
   *  the static fixture = the platform default 18%. */
  gstRate?: import("@/lib/bookingPricing").VendorGstRate;
  rating: number;
  reviews: number;
  /** Vendor-declared Google rating (0–5) + review count, imported at
   *  registration and shown as a "Google" badge on their card. */
  googleRating?: number;
  googleReviews?: number;
  /** Per-plate amount added on top of the package base when this vendor is
   *  chosen — already resolved to the band being browsed (see `tierPerPlate`),
   *  so pricing never has to know which band it's on. */
  perPlate: number;
  /** The caterer's own per-plate uplift for THIS course on each band, when they
   *  price a band differently (a six-dish Platinum spread costing more than a
   *  two-dish Silver one). A band with no entry bills the flat `perPlate`.
   *  Carried for display; the wizard reads the already-resolved `perPlate`. */
  tierPerPlate?: Partial<Record<"Silver" | "Gold" | "Platinum", number>>;
  image: string;
  items: CategoryItem[];
  /** True for live (account-owned) vendors assembled from the vendor store —
   *  they bypass the Silver carousel cap and are filtered by event city. */
  live?: boolean;
  /** Admin-pinned "Top 5" brand (Vendor Management → Push to Top 5) — ordered
   *  first in every roster and always visible on capped tiers. */
  pinned?: boolean;
  /** Live vendor's base city; curated seeds are city-agnostic. */
  city?: string;
  /** Marketplace tier band(s) this vendor sits in — mirrors the catalog's
   *  price-derived / admin-assigned tiers. Drives the Single Stall tier lens and
   *  the fixed Silver/Gold rosters. Absent on the static fallback fixture, where
   *  no tier gate is applied (behaviour stays unchanged until /api/menu answers). */
  tiers?: ("Silver" | "Gold" | "Platinum")[];
  /** How many dishes this vendor lets a guest pick from THIS course, per feast
   *  band — set by the caterer in their dashboard and overriding the platform's
   *  `packageCategoryItems` for them alone. A missing tier keeps the platform
   *  number; `0` drops the vendor from this course's roster on that band.
   *  Absent on the static fallback fixture and on curated seeds. */
  tierItems?: Partial<Record<"Silver" | "Gold" | "Platinum", number>>;
  /** How this stall sells on Single Stall, set by the caterer in their
   *  dashboard. `"fixed"` — a set spread: every dish below is served, the guest
   *  customises nothing, and the stall bills at `perPlate`. `"varied"` — the
   *  guest picks delicacies and pays each dish's own `price`. Absent (curated
   *  seeds, the static fallback fixture) reads as `"fixed"`, the platform
   *  default. Ignored on the Silver/Gold/Platinum feasts, which always run on
   *  the per-band dish quota. */
  menuType?: "fixed" | "varied";
  /** Minimum advance-booking notice (in days) this stall needs before the event —
   *  the "as per vendor specification" rule for the Custom single-stall flow.
   *  Omitted → `DEFAULT_VENDOR_LEAD_DAYS` (2). `0` = same-day orders accepted. */
  leadDays?: number;
  /** The vendor's own Single Stall terms for THIS course, carried from their
   *  dashboard (`stallConfig.categoryPricing[courseId]`, `minPax`,
   *  `leadHours`) so the booking flow can enforce them. Absent on curated seeds
   *  and on vendors that declared none; every field is individually optional. */
  stallTerms?: StallTerms;
  /** True when this course is one of the stalls the vendor set up in their
   *  Single Stall builder (`stallConfig.categories`) — as opposed to a feast
   *  course (welcome drinks, starters, main…). The Single Stall flow sells
   *  only these when a vendor has any. Absent on seeds and legacy vendors. */
  stallCourse?: boolean;
  /** The vendor's own name for this stall, when it's a stall they named
   *  themselves in the builder ("Royal Festive Main Course Spread") — such
   *  stalls publish under the generic "Regional Specialties" course, and this
   *  is what the Single Stall flow should call them instead. */
  stallName?: string;
}

/** A live vendor's Single Stall terms as published in `/api/menu`. */
export interface StallTerms {
  /** Vendor's fixed per-plate price for this stall course (₹). */
  fixedPerPlate?: number;
  /** Minimum guests the vendor guarantees / requires for this stall course. */
  minPaxGuarantee?: number;
  /** Vendor-wide minimum guest count. */
  minPax?: number;
  /** Minimum booking lead time the vendor needs (hours). */
  leadHours?: number;
  /** The vendor's own Single Stall notice in days (0 = same day), when set —
   *  replaces the platform default vendor lead. See `stallNotice.ts`. */
  noticeDays?: number;
  /** Same-day orders close at this IST time ("HH:MM") when `noticeDays` is 0. */
  sameDayCutoff?: string;
}

export interface MenuCategory {
  id: string;
  name: string;
  nameHi: string;
  icon: string;
  /** One-line note shown in the "what's included" strip. */
  blurb: string;
  blurbHi: string;
  vendors: CategoryVendor[];
}

/** Compact item builder — ids are unique within a vendor (selection resets
 *  whenever the customer switches vendors, so global uniqueness isn't needed). */
const mkItems = (
  vendorId: string,
  defs: [name: string, diet?: DietType][],
): CategoryItem[] =>
  defs.map(([name, diet], i) => ({ id: `${vendorId}-${i}`, name, diet: diet ?? "veg" }));

const vImg = (id: string) => img(id, 300);

export const menuCategories: MenuCategory[] = [
  {
    id: "welcome",
    name: "Welcome Drinks",
    nameHi: "वेलकम ड्रिंक्स",
    icon: "glass",
    blurb: "Refreshing arrival drinks to greet your guests.",
    blurbHi: "मेहमानों के स्वागत के लिए ताज़ा पेय।",
    // Beverages are same-day fulfillable, so these stalls accept walk-up /
    // same-day Custom orders (leadDays: 0). Other courses keep the 2-day default.
    vendors: [
      { id: "wd-sparkle", name: "Sip & Sparkle", rating: 4.8, reviews: 210, perPlate: 40, leadDays: 0, image: vImg("photo-1437418747212-8d9709afab22"),
        items: mkItems("wd-sparkle", [["Masala Jaljeera"], ["Aam Panna"], ["Tender Coconut Cooler"], ["Rose Sharbat"], ["Thandai"], ["Virgin Mojito"]]) },
      { id: "wd-sharbat", name: "Sharbat House", rating: 4.7, reviews: 165, perPlate: 35, leadDays: 0, image: vImg("photo-1601050690597-df0568f70950"),
        items: mkItems("wd-sharbat", [["Rose Sharbat"], ["Khus Sharbat"], ["Spiced Buttermilk"], ["Masala Jaljeera"], ["Kokum Cooler"], ["Nimbu Pani"]]) },
      { id: "wd-cooler", name: "Cooler Co.", rating: 4.6, reviews: 140, perPlate: 30, leadDays: 0, image: "/landing/catering/svc_bev.jpg",
        items: mkItems("wd-cooler", [["Tender Coconut Cooler"], ["Spiced Buttermilk"], ["Virgin Mojito"], ["Nimbu Pani"], ["Aam Panna"], ["Masala Jaljeera"]]) },
      { id: "wd-mocktail", name: "Mocktail Mantra", rating: 4.7, reviews: 188, perPlate: 45, leadDays: 0, image: vImg("photo-1437418747212-8d9709afab22"),
        items: mkItems("wd-mocktail", [["Virgin Mojito"], ["Blue Lagoon"], ["Fruit Punch"], ["Thandai"], ["Rose Sharbat"], ["Kokum Cooler"]]) },
      { id: "wd-fizz", name: "Fizz & Co.", rating: 4.6, reviews: 132, perPlate: 38, leadDays: 0, image: vImg("photo-1601050690597-df0568f70950"),
        items: mkItems("wd-fizz", [["Jaljeera Fizz"], ["Cola Float"], ["Lemon Soda"], ["Aam Panna"], ["Watermelon Cooler"], ["Mint Lemonade"]]) },
      { id: "wd-juice", name: "Juice Junction", rating: 4.7, reviews: 174, perPlate: 42, leadDays: 0, image: "/landing/catering/lc_mocktails.jpg",
        items: mkItems("wd-juice", [["Fresh Orange"], ["Mosambi Juice"], ["Sugarcane Juice"], ["Pineapple Cooler"], ["Tender Coconut Cooler"], ["Mixed Fruit Punch"]]) },
    ],
  },
  {
    id: "starters",
    name: "Starters",
    nameHi: "स्टार्टर",
    icon: "flame",
    blurb: "Hot, hand-passed bites to open the feast.",
    blurbHi: "भोज की शुरुआत के लिए गरमागरम स्टार्टर।",
    vendors: [
      { id: "st-tandoor", name: "Tandoor Tales", rating: 4.8, reviews: 260, perPlate: 70, image: vImg("photo-1567188040759-fb8a883dc6d8"),
        items: mkItems("st-tandoor", [["Paneer Tikka"], ["Tandoori Mushroom"], ["Hara Bhara Kebab"], ["Chicken Tikka", "non-veg"], ["Mutton Seekh Kebab", "non-veg"], ["Tandoori Aloo"]]) },
      { id: "st-kebab", name: "Kebab Korner", rating: 4.7, reviews: 205, perPlate: 65, image: vImg("photo-1633945274405-b6c8069047b0"),
        items: mkItems("st-kebab", [["Galouti Kebab", "non-veg"], ["Mutton Seekh Kebab", "non-veg"], ["Hara Bhara Kebab"], ["Chicken Malai Tikka", "non-veg"], ["Paneer Tikka"], ["Shami Kebab", "non-veg"]]) },
      { id: "st-crispy", name: "Crispy Counter", rating: 4.6, reviews: 150, perPlate: 55, image: vImg("photo-1585032226651-759b368d7246"),
        items: mkItems("st-crispy", [["Chilli Gobi"], ["Veg Spring Roll"], ["Crispy Corn"], ["Honey Chilli Potato"], ["Paneer 65"], ["Veg Manchurian"]]) },
      { id: "st-grill", name: "Grill & Gather", rating: 4.7, reviews: 230, perPlate: 75, image: vImg("photo-1606471191009-63994c53433b"),
        items: mkItems("st-grill", [["Chicken Tikka", "non-veg"], ["Amritsari Fish", "non-veg"], ["Paneer Tikka"], ["Tandoori Prawns", "non-veg"], ["Hara Bhara Kebab"], ["Malai Broccoli"]]) },
      { id: "st-sizzle", name: "Sizzle Studio", rating: 4.6, reviews: 178, perPlate: 60, image: vImg("photo-1585032226651-759b368d7246"),
        items: mkItems("st-sizzle", [["Veg Seekh"], ["Paneer Tikka"], ["Soya Chaap"], ["Chicken Malai Tikka", "non-veg"], ["Tandoori Mushroom"], ["Hara Bhara Kebab"]]) },
      { id: "st-smoke", name: "Smoke & Spice", rating: 4.8, reviews: 244, perPlate: 78, image: vImg("photo-1633945274405-b6c8069047b0"),
        items: mkItems("st-smoke", [["Mutton Seekh Kebab", "non-veg"], ["Galouti Kebab", "non-veg"], ["Smoked Paneer Tikka"], ["Tandoori Chicken", "non-veg"], ["Achari Aloo"], ["Malai Broccoli"]]) },
    ],
  },
  {
    id: "live",
    name: "Live Counters",
    nameHi: "लाइव काउंटर",
    icon: "flame",
    blurb: "Made-to-order stations cooked in front of guests.",
    blurbHi: "मेहमानों के सामने बनने वाले लाइव काउंटर।",
    vendors: [
      { id: "lc-flame", name: "Live Flame Co.", rating: 4.8, reviews: 240, perPlate: 90, image: "/landing/catering/svc_live.jpg",
        items: mkItems("lc-flame", [["Live Tandoor"], ["Dosa Station"], ["Pasta Counter"], ["Tawa Pulao"], ["Momo Counter"], ["Jalebi Live"]]) },
      { id: "lc-dosa", name: "Dosa Dynamics", rating: 4.7, reviews: 190, perPlate: 70, image: vImg("photo-1630383249896-424e482df921"),
        items: mkItems("lc-dosa", [["Live Dosa"], ["Uttapam Station"], ["Idli Bar"], ["Filter Coffee"], ["Medu Vada"], ["Pongal Live"]]) },
      { id: "lc-pasta", name: "Pasta Piazza", rating: 4.6, reviews: 160, perPlate: 80, image: vImg("photo-1473093295043-cdd812d0e601"),
        items: mkItems("lc-pasta", [["Pasta Counter"], ["Pizza Station"], ["Garlic Bread"], ["Risotto Live"], ["Bruschetta Bar"], ["Mac & Cheese"]]) },
      { id: "lc-chaat", name: "Chaat Circuit", rating: 4.7, reviews: 275, perPlate: 60, image: vImg("photo-1606491956689-2ea866880c84"),
        items: mkItems("lc-chaat", [["Golgappa Bar"], ["Tikki Chaat"], ["Papdi Chaat"], ["Dahi Bhalla"], ["Bhel Counter"], ["Raj Kachori"]]) },
      { id: "lc-grill", name: "Grill Theatre", rating: 4.6, reviews: 168, perPlate: 95, image: vImg("photo-1567188040759-fb8a883dc6d8"),
        items: mkItems("lc-grill", [["Live Tandoor"], ["Sizzler Station"], ["Kebab Counter"], ["Grilled Veg Live"], ["Tawa Pulao"], ["Live Naan"]]) },
      { id: "lc-wok", name: "Wok Live", rating: 4.7, reviews: 202, perPlate: 85, image: vImg("photo-1473093295043-cdd812d0e601"),
        items: mkItems("lc-wok", [["Live Noodles"], ["Stir-Fry Station"], ["Momo Counter"], ["Schezwan Rice Live"], ["Dim Sum Bar"], ["Manchurian Live"]]) },
    ],
  },
  {
    id: "chaat",
    name: "Chaat",
    nameHi: "चाट",
    icon: "bowl",
    blurb: "Tangy, street-style chaat counters.",
    blurbHi: "चटपटे स्ट्रीट-स्टाइल चाट काउंटर।",
    vendors: [
      { id: "ch-tuesday", name: "Tuesday Chaat Corner", rating: 4.7, reviews: 150, perPlate: 55, image: vImg("photo-1601050690597-df0568f70950"),
        items: mkItems("ch-tuesday", [["Golgappa / Pani Puri"], ["Aloo Tikki Chaat"], ["Papdi Chaat"], ["Dahi Bhalla"], ["Samosa Chaat"], ["Raj Kachori"]]) },
      { id: "ch-royal", name: "Royal Chaat House", rating: 4.9, reviews: 195, perPlate: 65, image: "/landing/catering/lc_chaat.jpg",
        items: mkItems("ch-royal", [["Raj Kachori"], ["Bhel Puri"], ["Sev Puri"], ["Dahi Puri"], ["Tikki Chaat"], ["Palak Chaat"]]) },
      { id: "ch-lucknow", name: "Lucknow Chaat Bhandar", rating: 4.8, reviews: 142, perPlate: 50, image: vImg("photo-1567188040759-fb8a883dc6d8"),
        items: mkItems("ch-lucknow", [["Basket Chaat"], ["Matar Tikki"], ["Pani Puri"], ["Dahi Bhalla"], ["Papdi Chaat"], ["Bhel Counter"]]) },
      { id: "ch-aradh", name: "Aradh Chaat Point", rating: 4.6, reviews: 118, perPlate: 45, image: vImg("photo-1606491956689-2ea866880c84"),
        items: mkItems("ch-aradh", [["Pani Puri"], ["Sev Puri"], ["Aloo Tikki Chaat"], ["Dahi Puri"], ["Samosa Chaat"], ["Bhel Puri"]]) },
      { id: "ch-banaras", name: "Banaras Chaat Co.", rating: 4.8, reviews: 176, perPlate: 58, image: vImg("photo-1601050690597-df0568f70950"),
        items: mkItems("ch-banaras", [["Tamatar Chaat"], ["Palak Patta Chaat"], ["Aloo Tikki Chaat"], ["Golgappa / Pani Puri"], ["Dahi Bhalla"], ["Basket Chaat"]]) },
      { id: "ch-street", name: "Street Chaat Lab", rating: 4.6, reviews: 134, perPlate: 48, image: vImg("photo-1567188040759-fb8a883dc6d8"),
        items: mkItems("ch-street", [["Bhel Puri"], ["Sev Puri"], ["Pani Puri"], ["Ragda Pattice"], ["Dahi Puri"], ["Samosa Chaat"]]) },
    ],
  },
  {
    id: "chinese",
    name: "Chinese",
    nameHi: "चाइनीज़",
    icon: "noodles",
    blurb: "Wok-fresh Indo-Chinese favourites.",
    blurbHi: "वोक-फ्रेश इंडो-चाइनीज़ पसंदीदा।",
    vendors: [
      { id: "cn-wok", name: "Wok & Roll", rating: 4.7, reviews: 198, perPlate: 75, image: vImg("photo-1585032226651-759b368d7246"),
        items: mkItems("cn-wok", [["Veg Hakka Noodles"], ["Veg Manchurian"], ["Chilli Paneer"], ["Chicken Hakka Noodles", "non-veg"], ["Chilli Chicken", "non-veg"], ["Veg Fried Rice"]]) },
      { id: "cn-dragon", name: "Dragon Dynasty", rating: 4.8, reviews: 224, perPlate: 85, image: vImg("photo-1473093295043-cdd812d0e601"),
        items: mkItems("cn-dragon", [["Schezwan Noodles"], ["Chilli Paneer"], ["Veg Spring Roll"], ["Chicken Manchurian", "non-veg"], ["Schezwan Fried Rice"], ["Honey Chilli Potato"]]) },
      { id: "cn-bamboo", name: "Bamboo House", rating: 4.6, reviews: 165, perPlate: 70, image: vImg("photo-1565895405227-31cffbe0cf86"),
        items: mkItems("cn-bamboo", [["Veg Fried Rice"], ["Hakka Noodles"], ["Gobi Manchurian"], ["Crispy Chilli Baby Corn"], ["Chilli Chicken", "non-veg"], ["Hot & Sour Soup"]]) },
      { id: "cn-mandarin", name: "Mandarin Express", rating: 4.7, reviews: 187, perPlate: 80, image: vImg("photo-1585032226651-759b368d7246"),
        items: mkItems("cn-mandarin", [["Chilli Paneer"], ["Schezwan Noodles"], ["Veg Manchurian"], ["Drums of Heaven", "non-veg"], ["Chicken Fried Rice", "non-veg"], ["Spring Roll"]]) },
      { id: "cn-canton", name: "Canton Kitchen", rating: 4.6, reviews: 156, perPlate: 72, image: vImg("photo-1473093295043-cdd812d0e601"),
        items: mkItems("cn-canton", [["Veg Hakka Noodles"], ["Chilli Garlic Noodles"], ["Gobi Manchurian"], ["Chilli Chicken", "non-veg"], ["Veg Fried Rice"], ["Spring Roll"]]) },
      { id: "cn-sichuan", name: "Sichuan Street", rating: 4.8, reviews: 209, perPlate: 82, image: vImg("photo-1565895405227-31cffbe0cf86"),
        items: mkItems("cn-sichuan", [["Schezwan Noodles"], ["Chilli Paneer"], ["Crispy Chilli Baby Corn"], ["Kung Pao Chicken", "non-veg"], ["Schezwan Fried Rice"], ["Hot & Sour Soup"]]) },
    ],
  },
  {
    id: "south-indian",
    name: "South Indian",
    nameHi: "साउथ इंडियन",
    icon: "leaf",
    blurb: "Dosas, idlis and South Indian classics.",
    blurbHi: "डोसा, इडली और साउथ इंडियन क्लासिक्स।",
    vendors: [
      { id: "si-dakshin", name: "Dakshin Delights", rating: 4.8, reviews: 232, perPlate: 70, image: vImg("photo-1630383249896-424e482df921"),
        items: mkItems("si-dakshin", [["Masala Dosa"], ["Idli Sambar"], ["Medu Vada"], ["Uttapam"], ["Pongal"], ["Filter Coffee"]]) },
      { id: "si-chettinad", name: "Chettinad Feast Co.", rating: 4.8, reviews: 212, perPlate: 80, image: vImg("photo-1630383249896-424e482df921"),
        items: mkItems("si-chettinad", [["Ghee Roast Dosa"], ["Rava Dosa"], ["Curd Rice"], ["Sambar & Rasam"], ["Lemon Rice"], ["Mysore Bonda"]]) },
      { id: "si-namma", name: "Namma Ruchi", rating: 4.7, reviews: 201, perPlate: 65, image: vImg("photo-1630383249896-424e482df921"),
        items: mkItems("si-namma", [["Idli Sambar"], ["Set Dosa"], ["Vada"], ["Coconut Chutney"], ["Bisi Bele Bath"], ["Pongal"]]) },
      { id: "si-madras", name: "Madras Tiffin Room", rating: 4.6, reviews: 158, perPlate: 60, image: vImg("photo-1630383249896-424e482df921"),
        items: mkItems("si-madras", [["Plain Dosa"], ["Masala Dosa"], ["Idli"], ["Medu Vada"], ["Upma"], ["Filter Coffee"]]) },
      { id: "si-coastal", name: "Coastal Tiffins", rating: 4.7, reviews: 184, perPlate: 68, image: vImg("photo-1630383249896-424e482df921"),
        items: mkItems("si-coastal", [["Neer Dosa"], ["Appam"], ["Idiyappam"], ["Sambar & Rasam"], ["Coconut Chutney"], ["Filter Coffee"]]) },
      { id: "si-anna", name: "Anna's Mess", rating: 4.6, reviews: 149, perPlate: 58, image: vImg("photo-1546833999-b9f581a1996d"),
        items: mkItems("si-anna", [["Masala Dosa"], ["Mini Idli"], ["Medu Vada"], ["Pongal"], ["Lemon Rice"], ["Curd Rice"]]) },
    ],
  },
  {
    id: "pizza",
    name: "Pizza",
    nameHi: "पिज़्ज़ा",
    icon: "flame",
    blurb: "Hand-tossed pizzas, baked live at the counter.",
    blurbHi: "काउंटर पर ताज़ा बेक होते हैंड-टॉस्ड पिज़्ज़ा।",
    vendors: [
      { id: "pz-forno", name: "Forno Live", rating: 4.8, reviews: 214, perPlate: 120, image: vImg("photo-1513104890138-7c749659a591"),
        items: mkItems("pz-forno", [["Margherita"], ["Farmhouse"], ["Tandoori Paneer"], ["Corn & Olive"], ["Chicken Tikka Pizza", "non-veg"], ["Four Cheese"]]) },
      { id: "pz-napoli", name: "Napoli Express", rating: 4.7, reviews: 178, perPlate: 110, image: vImg("photo-1567188040759-fb8a883dc6d8"),
        items: mkItems("pz-napoli", [["Margherita"], ["Veggie Supreme"], ["Peri Peri Paneer"], ["Pesto Veg"], ["BBQ Chicken", "non-veg"], ["Cheese Burst"]]) },
      { id: "pz-woodfire", name: "Wood-Fired Co.", rating: 4.8, reviews: 236, perPlate: 140, image: vImg("photo-1513104890138-7c749659a591"),
        items: mkItems("pz-woodfire", [["Margherita"], ["Four Cheese"], ["Tandoori Paneer"], ["Farmhouse"], ["Chicken Tikka Pizza", "non-veg"], ["Mushroom & Truffle"]]) },
      { id: "pz-slice", name: "Slice Society", rating: 4.6, reviews: 152, perPlate: 95, image: vImg("photo-1567188040759-fb8a883dc6d8"),
        items: mkItems("pz-slice", [["Margherita"], ["Corn & Olive"], ["Veggie Supreme"], ["Cheese Burst"], ["Peri Peri Paneer"], ["Farmhouse"]]) },
      { id: "pz-crust", name: "Crust & Co.", rating: 4.7, reviews: 190, perPlate: 125, image: vImg("photo-1513104890138-7c749659a591"),
        items: mkItems("pz-crust", [["Thin Crust Margherita"], ["Pesto Veg"], ["Four Cheese"], ["Tandoori Paneer"], ["BBQ Chicken", "non-veg"], ["Mushroom & Truffle"]]) },
      { id: "pz-mill", name: "Margherita Mill", rating: 4.6, reviews: 141, perPlate: 100, image: vImg("photo-1567188040759-fb8a883dc6d8"),
        items: mkItems("pz-mill", [["Margherita"], ["Farmhouse"], ["Corn & Olive"], ["Veggie Supreme"], ["Cheese Burst"], ["Peri Peri Paneer"]]) },
    ],
  },
  {
    id: "pasta",
    name: "Pasta",
    nameHi: "पास्ता",
    icon: "noodles",
    blurb: "Pastas tossed to order in front of guests.",
    blurbHi: "मेहमानों के सामने ऑर्डर पर बनते पास्ता।",
    vendors: [
      { id: "pa-alfredo", name: "Alfredo Station", rating: 4.8, reviews: 205, perPlate: 110, image: vImg("photo-1585032226651-759b368d7246"),
        items: mkItems("pa-alfredo", [["Penne Alfredo"], ["White Sauce Pasta"], ["Mac & Cheese"], ["Aglio e Olio"], ["Chicken Alfredo", "non-veg"], ["Baked Pasta"]]) },
      { id: "pa-roma", name: "Roma Pasta Bar", rating: 4.7, reviews: 176, perPlate: 100, image: vImg("photo-1567188040759-fb8a883dc6d8"),
        items: mkItems("pa-roma", [["Arrabbiata"], ["Pesto Pasta"], ["Spaghetti Napolitana"], ["Penne Alfredo"], ["Aglio e Olio"], ["Lasagna"]]) },
      { id: "pa-penne", name: "Penne Lane", rating: 4.6, reviews: 148, perPlate: 90, image: vImg("photo-1585032226651-759b368d7246"),
        items: mkItems("pa-penne", [["Penne Alfredo"], ["Arrabbiata"], ["Mac & Cheese"], ["White Sauce Pasta"], ["Pesto Pasta"], ["Baked Pasta"]]) },
      { id: "pa-basil", name: "Basil & Cream", rating: 4.7, reviews: 192, perPlate: 115, image: vImg("photo-1567188040759-fb8a883dc6d8"),
        items: mkItems("pa-basil", [["Pesto Pasta"], ["Ravioli"], ["Penne Alfredo"], ["Lasagna"], ["Aglio e Olio"], ["Chicken Alfredo", "non-veg"]]) },
      { id: "pa-tossed", name: "Tossed Live", rating: 4.6, reviews: 134, perPlate: 85, image: vImg("photo-1585032226651-759b368d7246"),
        items: mkItems("pa-tossed", [["Arrabbiata"], ["White Sauce Pasta"], ["Aglio e Olio"], ["Mac & Cheese"], ["Spaghetti Napolitana"], ["Pesto Pasta"]]) },
      { id: "pa-olive", name: "Olive Kitchen", rating: 4.8, reviews: 218, perPlate: 125, image: vImg("photo-1567188040759-fb8a883dc6d8"),
        items: mkItems("pa-olive", [["Ravioli"], ["Lasagna"], ["Pesto Pasta"], ["Penne Alfredo"], ["Baked Pasta"], ["Chicken Alfredo", "non-veg"]]) },
    ],
  },
  {
    id: "main",
    name: "Main Course",
    nameHi: "मेन कोर्स",
    icon: "bowl",
    blurb: "Signature curries, biryanis and breads.",
    blurbHi: "खास करी, बिरयानी और ब्रेड।",
    vendors: [
      { id: "mc-awadhi", name: "Awadhi Royal", rating: 4.9, reviews: 412, perPlate: 120, image: vImg("photo-1555939594-58d7cb561ad1"),
        items: mkItems("mc-awadhi", [["Paneer Butter Masala"], ["Dal Makhani"], ["Mutton Rogan Josh", "non-veg"], ["Butter Chicken", "non-veg"], ["Veg Dum Biryani"], ["Assorted Naan"]]) },
      { id: "mc-nawabi", name: "Nawabi Dawat", rating: 4.8, reviews: 287, perPlate: 90, image: vImg("photo-1556910103-1c02745aae4d"),
        items: mkItems("mc-nawabi", [["Butter Chicken", "non-veg"], ["Malai Kofta"], ["Dal Makhani"], ["Mutton Dum Biryani", "non-veg"], ["Shahi Paneer"], ["Tandoori Roti"]]) },
      { id: "mc-spice", name: "Spice Symphony", rating: 4.7, reviews: 198, perPlate: 70, image: vImg("photo-1414235077428-338989a2e8c0"),
        items: mkItems("mc-spice", [["Veg Manchurian"], ["Paneer Butter Masala"], ["Chicken Chettinad", "non-veg"], ["Jeera Rice"], ["Dal Tadka"], ["Butter Naan"]]) },
      { id: "mc-ganga", name: "Ganga Caterers", rating: 4.6, reviews: 156, perPlate: 55, image: "/landing/catering/menu_thali.jpg",
        items: mkItems("mc-ganga", [["Malai Kofta"], ["Sambar & Rasam"], ["Dal Makhani"], ["Veg Dum Biryani"], ["Mix Veg Handi"], ["Tandoori Roti"]]) },
      { id: "mc-mughal", name: "Mughal Mahal", rating: 4.8, reviews: 268, perPlate: 110, image: vImg("photo-1556910103-1c02745aae4d"),
        items: mkItems("mc-mughal", [["Shahi Paneer"], ["Dal Bukhara"], ["Mutton Korma", "non-veg"], ["Murgh Makhani", "non-veg"], ["Hyderabadi Biryani"], ["Sheermal"]]) },
      { id: "mc-rasoi", name: "Rasoi Royale", rating: 4.7, reviews: 221, perPlate: 80, image: vImg("photo-1414235077428-338989a2e8c0"),
        items: mkItems("mc-rasoi", [["Kadhai Paneer"], ["Dal Tadka"], ["Veg Biryani"], ["Chicken Curry", "non-veg"], ["Mix Veg"], ["Butter Naan"]]) },
    ],
  },
  {
    id: "breads",
    name: "Breads",
    nameHi: "ब्रेड",
    icon: "dosa",
    blurb: "Tandoori rotis, naans and parathas, hot off the tandoor.",
    blurbHi: "तंदूर से गरमागरम रोटी, नान और पराठे।",
    vendors: [
      { id: "br-tandoor", name: "Tandoor Roti House", rating: 4.8, reviews: 226, perPlate: 35, image: vImg("photo-1546833999-b9f581a1996d"),
        items: mkItems("br-tandoor", [["Butter Naan"], ["Tandoori Roti"], ["Lachha Parantha"], ["Garlic Naan"], ["Missi Roti"], ["Rumali Roti"]]) },
      { id: "br-naan", name: "Naan Nirvana", rating: 4.7, reviews: 184, perPlate: 40, image: vImg("photo-1556910103-1c02745aae4d"),
        items: mkItems("br-naan", [["Butter Naan"], ["Garlic Naan"], ["Cheese Naan"], ["Kulcha"], ["Tandoori Roti"], ["Lachha Parantha"]]) },
      { id: "br-sheermal", name: "Sheermal & Co.", rating: 4.8, reviews: 198, perPlate: 45, image: "/landing/catering/menu_thali.jpg",
        items: mkItems("br-sheermal", [["Sheermal"], ["Taftan"], ["Rumali Roti"], ["Butter Naan"], ["Khasta Roti"], ["Warqi Parantha"]]) },
      { id: "br-chulha", name: "Chulha Breads", rating: 4.6, reviews: 142, perPlate: 28, image: vImg("photo-1556910103-1c02745aae4d"),
        items: mkItems("br-chulha", [["Tandoori Roti"], ["Missi Roti"], ["Bajre ki Roti"], ["Makki di Roti"], ["Puri"], ["Lachha Parantha"]]) },
      { id: "br-parantha", name: "Parantha Point", rating: 4.7, reviews: 167, perPlate: 38, image: vImg("photo-1601050690597-df0568f70950"),
        items: mkItems("br-parantha", [["Lachha Parantha"], ["Aloo Parantha"], ["Pudina Parantha"], ["Warqi Parantha"], ["Puri"], ["Bhatura"]]) },
      { id: "br-kulcha", name: "Kulcha King", rating: 4.6, reviews: 155, perPlate: 32, image: vImg("photo-1556910103-1c02745aae4d"),
        items: mkItems("br-kulcha", [["Amritsari Kulcha"], ["Stuffed Kulcha"], ["Butter Naan"], ["Bhatura"], ["Tandoori Roti"], ["Garlic Naan"]]) },
    ],
  },
  {
    id: "sweets",
    name: "Sweets",
    nameHi: "मिठाई",
    icon: "mithai",
    blurb: "A sweet finish — halwai-made desserts.",
    blurbHi: "हलवाई के हाथ की मिठाइयों के साथ मीठा अंत।",
    vendors: [
      { id: "sw-bengal", name: "Bengal Sweet Atelier", rating: 4.8, reviews: 320, perPlate: 85, image: vImg("photo-1601050690597-df0568f70950"),
        items: mkItems("sw-bengal", [["Jalebi Rabri"], ["Imarti"], ["Gulab Jamun"], ["Rasmalai"], ["Moong Halwa"], ["Gajar Halwa"]]) },
      { id: "sw-saffron", name: "Saffron Halwai", rating: 4.7, reviews: 240, perPlate: 70, image: vImg("photo-1631452180519-c014fe946bc7"),
        items: mkItems("sw-saffron", [["Gulab Jamun"], ["Gajar Halwa"], ["Moong Halwa"], ["Kaju Katli"], ["Rasmalai"], ["Jalebi Rabri"]]) },
      { id: "sw-ghasitaram", name: "Ghasitaram Classic", rating: 4.6, reviews: 190, perPlate: 60, image: vImg("photo-1578985545062-69928b1d9587"),
        items: mkItems("sw-ghasitaram", [["Kaju Katli"], ["Gulab Jamun"], ["Soan Papdi"], ["Rasgulla"], ["Gajar Halwa"], ["Imarti"]]) },
      { id: "sw-haldiram", name: "Haldiram Live", rating: 4.7, reviews: 280, perPlate: 75, image: vImg("photo-1601050690597-df0568f70950"),
        items: mkItems("sw-haldiram", [["Jalebi Rabri"], ["Imarti"], ["Gulab Jamun"], ["Rasmalai"], ["Moong Halwa"], ["Gajar Halwa"]]) },
      { id: "sw-mithai", name: "Mithai Mahal", rating: 4.8, reviews: 256, perPlate: 80, image: vImg("photo-1631452180519-c014fe946bc7"),
        items: mkItems("sw-mithai", [["Motichoor Laddu"], ["Kaju Katli"], ["Rasgulla"], ["Cham Cham"], ["Gulab Jamun"], ["Gajar Halwa"]]) },
      { id: "sw-kesar", name: "Kesar Sweets", rating: 4.7, reviews: 198, perPlate: 72, image: vImg("photo-1578985545062-69928b1d9587"),
        items: mkItems("sw-kesar", [["Kesar Peda"], ["Soan Papdi"], ["Gulab Jamun"], ["Rasmalai"], ["Moong Halwa"], ["Jalebi Rabri"]]) },
    ],
  },
  // ── Single-Stall-only categories ─────────────────────────────────────
  // Vendor stalls from the onboarding wizard publish into these. They are in
  // no feast package (`packageCategories`), so they only surface in the
  // Single Stall flow, which rosters every category a vendor has dishes in.
  {
    id: "juices",
    name: "Juices & Shakes",
    nameHi: "जूस और शेक",
    icon: "glass",
    blurb: "Fresh fruit juices, shakes and coolers.",
    blurbHi: "ताज़ा फलों के जूस, शेक और कूलर।",
    vendors: [],
  },
  {
    id: "beverages",
    name: "Beverages & Chai",
    nameHi: "पेय और चाय",
    icon: "cup",
    blurb: "Kulhad chai, coffee and hot beverages.",
    blurbHi: "कुल्हड़ चाय, कॉफ़ी और गर्म पेय।",
    vendors: [],
  },
  {
    id: "north-indian",
    name: "North Indian & Mughlai",
    nameHi: "उत्तर भारतीय और मुग़लई",
    icon: "bowl",
    blurb: "Curries, rolls, kebabs and tandoor specials.",
    blurbHi: "करी, रोल, कबाब और तंदूरी व्यंजन।",
    vendors: [],
  },
  {
    id: "snacks",
    name: "Snacks & Fast Food",
    nameHi: "स्नैक्स और फ़ास्ट फ़ूड",
    icon: "cart",
    blurb: "Sandwiches, burgers, fries and kathi rolls.",
    blurbHi: "सैंडविच, बर्गर, फ्राइज़ और काठी रोल।",
    vendors: [],
  },
  {
    id: "desserts",
    name: "Desserts & Sweets",
    nameHi: "मिठाइयाँ और डेज़र्ट",
    icon: "mithai",
    blurb: "Hot jalebi, gulab jamun, rabri and more.",
    blurbHi: "गरम जलेबी, गुलाब जामुन, रबड़ी और भी बहुत कुछ।",
    vendors: [],
  },
  {
    id: "ice-cream",
    name: "Ice Cream & Kulfi",
    nameHi: "आइसक्रीम और कुल्फ़ी",
    icon: "cupcake",
    blurb: "Rolled scoops, matka kulfi and sundaes.",
    blurbHi: "रोल्ड स्कूप, मटका कुल्फ़ी और संडे।",
    vendors: [],
  },
  {
    id: "street-food",
    name: "Street Food Specials",
    nameHi: "स्ट्रीट फ़ूड स्पेशल",
    icon: "flame",
    blurb: "Pav bhaji, chole bhature, dabeli and momos.",
    blurbHi: "पाव भाजी, छोले भटूरे, दाबेली और मोमोज़।",
    vendors: [],
  },
  {
    id: "breakfast",
    name: "Breakfast Counter",
    nameHi: "नाश्ता काउंटर",
    icon: "dosa",
    blurb: "Poori sabzi, parathas, poha and upma.",
    blurbHi: "पूरी सब्ज़ी, पराठे, पोहा और उपमा।",
    vendors: [],
  },
  {
    id: "regional",
    name: "Regional Specialties",
    nameHi: "क्षेत्रीय विशेष",
    icon: "store",
    blurb: "Awadhi, Rajasthani, Gujarati and local specials.",
    blurbHi: "अवधी, राजस्थानी, गुजराती और स्थानीय व्यंजन।",
    vendors: [],
  },
];

/**
 * Which menu categories (and in what order) each package opens up in the
 * booking builder. This MUST mirror the segments advertised on each package
 * card in the home page <Packages> section, so the tabs a guest sees on /book
 * match the package they selected.
 *   • Silver  — fixed menu: welcome, starters, main course, sweet
 *   • Gold    — multi-cuisine spread incl. live, chaat, chinese, south indian
 *   • Platinum— premium curated segments
 *   • Custom  — everything (build your own)
 */
export const packageCategories: Record<string, string[]> = {
  silver: ["welcome", "starters", "main", "breads", "sweets"],
  gold: ["welcome", "starters", "live", "chaat", "chinese", "south-indian", "pizza", "pasta", "main", "breads", "sweets"],
  platinum: ["welcome", "starters", "chaat", "live", "pizza", "pasta", "main", "breads", "sweets"],
  custom: ["welcome", "starters", "live", "chaat", "chinese", "south-indian", "pizza", "pasta", "main", "breads", "sweets"],
};

/**
 * Menu category ids that are **live stations** (cooked-to-order in front of
 * guests), not plated courses. The booking wizard pulls these out of the
 * "Menu building" step and gathers them into a dedicated "Live Stall" step, so
 * a guest builds their plated menu first, then chooses live counters. Any
 * category id NOT in this set is treated as a plated course.
 */
export const LIVE_STALL_CATEGORY_IDS = [
  "live",
  "chaat",
  "chinese",
  "south-indian",
  "pizza",
  "pasta",
] as const;

/** True when a menu category id is a live-station segment (see above). */
export const isLiveStallCategory = (id: string): boolean =>
  (LIVE_STALL_CATEGORY_IDS as readonly string[]).includes(id);

/**
 * How many items each package includes per category id. Drives the
 * "Sweets ×3" allowance strip and the "3/3 picked" counters in Step B.
 * Keys are kept in step with `packageCategories` above.
 */
export const packageCategoryItems: Record<string, Record<string, number>> = {
  silver: { welcome: 1, starters: 2, main: 3, breads: 1, sweets: 1 },
  gold: { welcome: 1, starters: 5, live: 1, chaat: 2, chinese: 2, "south-indian": 2, pizza: 2, pasta: 2, main: 5, breads: 2, sweets: 3 },
  platinum: { welcome: 2, starters: 6, chaat: 3, live: 2, pizza: 3, pasta: 3, main: 6, breads: 2, sweets: 4 },
  custom: { welcome: 2, starters: 6, live: 2, chaat: 3, chinese: 3, "south-indian": 3, pizza: 3, pasta: 3, main: 6, breads: 2, sweets: 4 },
};

/** Base per-plate price for a package id (₹). Custom bills only what's chosen. */
export const packageBasePerPlate: Record<string, number> = {
  silver: 799,
  gold: 1199,
  platinum: 1599,
  custom: 0,
};

/**
 * Minimum advance-booking lead time (in days) each package needs before the
 * event date — richer tiers source more vendors, so they need more notice.
 * A package only appears once the chosen date is at least this many days away.
 * Custom carries no fixed package lead: its notice is derived per-order from the
 * stalls the guest picks (see `DEFAULT_VENDOR_LEAD_DAYS` / each vendor's
 * `leadDays`), so `0` here is only the baseline the booking flow overrides.
 */
export const packageLeadDays: Record<string, number> = {
  silver: 7,
  gold: 21,
  platinum: 30,
  custom: 0,
};

/**
 * Default advance-booking notice (in days) for a single stall / individual
 * vendor in the Custom flow when it doesn't specify its own `leadDays`.
 * Vendors that accept same-day orders set `leadDays: 0`; the Custom order's
 * effective notice is the longest lead among the vendors it involves.
 */
export const DEFAULT_VENDOR_LEAD_DAYS = 2;

/** A vendor's effective advance-booking notice in days (its own `leadDays`, or
 *  the shared default). Works for both catalogue and course-level vendors. */
export function vendorLeadDays(v: { leadDays?: number }): number {
  return v.leadDays ?? DEFAULT_VENDOR_LEAD_DAYS;
}

/* ───────────────────────────────────────────────────────────────────────
   VENDOR CATALOG / LISTING — search & filter by city, state, cuisine, tier.
─────────────────────────────────────────────────────────────────────── */

export interface VendorListing {
  id: string;
  name: string;
  /** Every tier band this caterer serves (one per price band their packages
   *  cover) — ordered Silver → Gold → Platinum. A vendor can sit in several. */
  tiers: ("Silver" | "Gold" | "Platinum")[];
  rating: number;
  reviews: number;
  /** Vendor-declared Google rating (0–5) + review count, imported at
   *  registration and shown as a "Google" badge on the card. */
  googleRating?: number;
  googleReviews?: number;
  city: string;
  state: string;
  cuisines: string[];
  /** Special diets the kitchen cooks (lib/dietarySpecialities ids) — the
   *  homepage's Jain / Vegan / … tiles search on these. */
  dietarySpecialities?: string[];
  /** Meals / courses this caterer serves, e.g. "Main Course", "Dinner". */
  mealTypes: string[];
  diet: "Veg" | "Non-Veg" | "Veg & Non-Veg";
  priceFrom: number;
  /** Lowest Baina Box price (₹, any size) — what a box-selling card quotes
   *  "/ box". Absent when the vendor sells no priced boxes. */
  bainaFrom?: number;
  /** Lowest Essential Service rate (₹ per guest, across their guest bands).
   *  Absent when they sell no service or quote it on request. */
  serviceFrom?: number;
  verified: boolean;
  image: string;
  /** Minimum advance-booking notice (in days) this vendor needs before the event
   *  when picked for a Custom / add-on order — the "as per vendor specification"
   *  rule. Omitted → `DEFAULT_VENDOR_LEAD_DAYS` (2). `0` = same-day accepted. */
  leadDays?: number;
  /** Catering categories the vendor declared (`cateringCategories` ids). Live
   *  vendors carry their dashboard-declared set; curated seeds omit this and
   *  the catalog derives it via `listingCateringCategories`. */
  serviceCategories?: string[];
  /** Add-on counters & services the vendor declared (`vendorOfferings` ids).
   *  Live vendors carry their dashboard-declared set; curated seeds omit this
   *  and the catalog derives it via `listingOfferings`. */
  offerings?: string[];
  /** Per-counter spread — offering id → the items this vendor actually serves
   *  on it: their pick of the platform set menu plus anything they added
   *  themselves. Only present for counters the vendor edited in their
   *  dashboard; a missing key means the whole platform set menu. */
  offeringItems?: Record<string, AddOnMenuItem[]>;
  /** The vendor's signature dishes — exactly four dish names they self-select
   *  as what they're famous for, shown as tags on the catalog card. Absent /
   *  empty when the vendor hasn't chosen four. */
  featured?: string[];
  /** Curated demo listing (the static `vendorListings` below) rather than a
   *  real onboarded business — storefronts label it "Sample listing", never
   *  show it a Verified badge or its placeholder rating, and sort it after
   *  real vendors. */
  sample?: boolean;
  /** The Single Stall a "Book" button on this listing sells, resolved
   *  server-side against the booking roster (`/api/vendors` → `stalls`).
   *  `undefined` = not resolved yet; `null` = not bookable as a stall. */
  stall?: StallBrief | null;
}

/** Meal / course offerings used for the "Serves" filter on the catalog.
 *  "Hi-tea" is earned via the vendor's declared `hi-tea` add-on counter (see
 *  `addOns` / `toVendorListing`) rather than a menu section. */
export const mealTypeOptions: string[] = [
  "Breakfast", "Lunch", "Hi-tea", "Dinner", "Starters", "Main Course",
  "Desserts", "Live Counters",
];

/** Serving-time meal periods a guest picks in the booking wizard — the feast is
 *  served at one of these, alongside an exact clock time (see `formatClockTime`
 *  / `servingTimeLabel`). The clock time refines the slot within the meal. */
export const bookingMealTimes: { id: string; name: string; nameHi: string }[] = [
  { id: "Breakfast", name: "Breakfast", nameHi: "नाश्ता" },
  { id: "Lunch", name: "Lunch", nameHi: "दोपहर का भोजन" },
  { id: "Hi-tea", name: "Hi-tea", nameHi: "हाई-टी" },
  { id: "Dinner", name: "Dinner", nameHi: "रात्रि भोज" },
];

/** Food (diet) preference a guest declares for the feast in the booking wizard —
 *  travels onto the order, invoice ("Food preference") and admin / My-Bookings
 *  just like the serving time. Optional; the stored value is the English label
 *  (also used verbatim in English-only surfaces like the invoice/admin), while
 *  `nameHi` supplies the Hindi label for the wizard's own UI. Mirrors the vendor
 *  `diet` vocabulary, worded the way guests expect (Pure Veg / Non-veg / Both). */
export const bookingFoodPreferences: { value: string; nameHi: string }[] = [
  { value: "Pure Veg", nameHi: "शुद्ध शाकाहारी" },
  { value: "Non-veg", nameHi: "मांसाहारी" },
  { value: "Both", nameHi: "दोनों" },
];

/** Clock-time slots offered within each meal period, so a guest refines the
 *  serving time after picking the meal (e.g. Lunch → 1:30 PM). Values are
 *  24-hour `HH:MM` strings that feed straight into `eventTime` / `formatClockTime`
 *  (and the invoice's `servingTimeLabel`). Keyed by the `bookingMealTimes` id. */
export const bookingTimeSlots: Record<string, string[]> = {
  Breakfast: [
    "07:00", "07:30", "08:00", "08:30", "09:00",
    "09:30", "10:00", "10:30", "11:00",
  ],
  Lunch: [
    "11:30", "12:00", "12:30", "13:00", "13:30",
    "14:00", "14:30", "15:00", "15:30",
  ],
  "Hi-tea": [
    "16:00", "16:30", "17:00", "17:30",
  ],
  Dinner: [
    "18:00", "18:30", "19:00", "19:30", "20:00", "20:30",
    "21:00", "21:30", "22:00", "22:30", "23:00",
  ],
};

/** Map an exact `HH:MM` serving time to the meal period it falls in — morning →
 *  Breakfast, midday/afternoon → Lunch, evening/night → Dinner. Lets the vendor
 *  catalog turn a picked serving time into a "Serves" match: a vendor qualifies
 *  when its `mealTypes` cover the returned period. Hi-tea's late-afternoon slots
 *  deliberately fold into the adjacent Lunch / Dinner bands here — only vendors
 *  declaring the `hi-tea` add-on carry the "Hi-tea" meal type (reachable via the
 *  explicit "Serves" filter), so matching the time by the neighbouring meal keeps
 *  the catalog populated. Returns "" on empty / malformed input so callers can
 *  treat it as "no time chosen". */
export function mealPeriodForTime(hhmm?: string): string {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return "";
  const mins = h * 60 + m;
  if (mins < 11 * 60 + 15) return "Breakfast"; // up to 11:15
  if (mins < 17 * 60) return "Lunch"; // 11:15 – 16:59
  return "Dinner"; // 17:00 onward
}

/** A 24-hour `HH:MM` clock string → a friendly 12-hour label (e.g. "19:30" →
 *  "7:30 PM"). Empty / malformed input returns "" so callers can `.filter`. */
export function formatClockTime(hhmm?: string): string {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return "";
  const period = h < 12 ? "AM" : "PM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

/** Combine the meal period and clock time a guest chose into one display string
 *  (e.g. "Dinner · 7:30 PM"). Either part may be missing; returns "" when both
 *  are. Used across the receipt, invoice, WhatsApp share and admin/My-Bookings
 *  views so the serving time reads identically everywhere. */
export function servingTimeLabel(mealTime?: string, eventTime?: string): string {
  return [mealTime?.trim() || "", formatClockTime(eventTime)]
    .filter(Boolean)
    .join(" · ");
}

/** Every Indian state and union territory, alphabetical — the canonical
 *  spelling for a vendor's / venue's `state`. Vendor-facing forms pick from
 *  this list rather than free text so the catalog's State filter (which matches
 *  the string exactly) can never miss a listing over "Uttarpradesh" vs
 *  "Uttar Pradesh". Keep "Delhi" spelled exactly so — the seeded listings and
 *  live rows use it. The catalog filter itself lists only the states that
 *  actually have vendors, so growing this list doesn't bloat it. */
export const indianStates: string[] = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam",
  "Bihar", "Chandigarh", "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat",
  "Haryana", "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka",
  "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur",
  "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab",
  "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh",
  "Uttarakhand", "West Bengal",
];

/** Curated DEMO listings — placeholder brands that keep the catalog, the home
 *  page's category cards and the booking demo populated until real vendors
 *  fill each category. Every one is flagged `sample: true`: customer surfaces
 *  label it "Sample listing", suppress its Verified badge and placeholder
 *  rating/review count, and rank it below real approved vendors. The raw
 *  `verified` / `rating` / `reviews` values stay for the admin mock data. */
export const vendorListings: VendorListing[] = ([
  { id: "vl-1", name: "Awadhi Royal Caterers", tiers: ["Gold", "Platinum"], rating: 4.9, reviews: 412, city: "Lucknow", state: "Uttar Pradesh", cuisines: ["Mughlai", "North Indian"], mealTypes: ["Lunch", "Dinner", "Main Course", "Live Counters", "Desserts"], diet: "Veg & Non-Veg", priceFrom: 1349, verified: true, image: img("photo-1555939594-58d7cb561ad1", 500) },
  { id: "vl-2", name: "Nawabi Dawat", tiers: ["Silver", "Gold"], rating: 4.8, reviews: 287, city: "Lucknow", state: "Uttar Pradesh", cuisines: ["North Indian", "Punjabi"], mealTypes: ["Dinner", "Main Course", "Starters", "Desserts"], diet: "Veg & Non-Veg", priceFrom: 1199, verified: true, image: img("photo-1556910103-1c02745aae4d", 500) },
  { id: "vl-3", name: "Dilli Darbar Caterers", tiers: ["Gold", "Platinum"], rating: 4.7, reviews: 233, city: "Delhi", state: "Delhi", cuisines: ["Mughlai", "Chinese"], mealTypes: ["Lunch", "Dinner", "Main Course", "Live Counters"], diet: "Veg & Non-Veg", priceFrom: 1250, verified: true, image: img("photo-1633945274405-b6c8069047b0", 500) },
  { id: "vl-4", name: "Marathi Mejwani", tiers: ["Silver"], rating: 4.6, reviews: 144, city: "Mumbai", state: "Maharashtra", cuisines: ["North Indian", "Continental"], mealTypes: ["Breakfast", "Lunch", "Main Course", "Desserts"], diet: "Veg", priceFrom: 999, verified: true, image: "/landing/catering/menu_thali.jpg" },
  { id: "vl-5", name: "Namma Ruchi Caterers", tiers: ["Silver", "Gold"], rating: 4.8, reviews: 201, city: "Bengaluru", state: "Karnataka", cuisines: ["South Indian", "Chinese"], mealTypes: ["Breakfast", "Lunch", "Dinner", "Live Counters"], diet: "Veg & Non-Veg", priceFrom: 1050, verified: true, image: img("photo-1630383249896-424e482df921", 500) },
  { id: "vl-6", name: "Bengal Bhoj", tiers: ["Gold", "Platinum"], rating: 4.9, reviews: 318, city: "Kolkata", state: "West Bengal", cuisines: ["Bengali", "Mughlai"], mealTypes: ["Lunch", "Dinner", "Main Course", "Desserts", "Live Counters"], diet: "Veg & Non-Veg", priceFrom: 1299, verified: true, image: img("photo-1565557623262-b51c2513a641", 500) },
  { id: "vl-7", name: "Nizami Daawat", tiers: ["Gold"], rating: 4.7, reviews: 176, city: "Hyderabad", state: "Telangana", cuisines: ["Mughlai", "South Indian"], mealTypes: ["Dinner", "Main Course", "Starters"], diet: "Non-Veg", priceFrom: 1180, verified: true, image: img("photo-1633945274405-b6c8069047b0", 500) },
  { id: "vl-8", name: "Rajwada Rasoi", tiers: ["Silver"], rating: 4.5, reviews: 98, city: "Jaipur", state: "Rajasthan", cuisines: ["North Indian", "Punjabi"], mealTypes: ["Lunch", "Main Course", "Desserts"], diet: "Veg", priceFrom: 949, verified: true, image: "/landing/catering/cu_rajasthani.jpg" },
  { id: "vl-9", name: "Chettinad Feast Co.", tiers: ["Silver", "Gold"], rating: 4.8, reviews: 212, city: "Chennai", state: "Tamil Nadu", cuisines: ["South Indian"], mealTypes: ["Breakfast", "Lunch", "Dinner", "Main Course"], diet: "Veg & Non-Veg", priceFrom: 1090, verified: true, image: img("photo-1630383249896-424e482df921", 500) },
  { id: "vl-10", name: "Maratha Spice Caterers", tiers: ["Silver", "Gold"], rating: 4.6, reviews: 134, city: "Pune", state: "Maharashtra", cuisines: ["Continental", "Chinese"], mealTypes: ["Lunch", "Starters", "Main Course", "Live Counters"], diet: "Veg & Non-Veg", priceFrom: 1020, verified: false, image: img("photo-1414235077428-338989a2e8c0", 500) },
  { id: "vl-11", name: "Tandoor Tales", tiers: ["Silver"], rating: 4.5, reviews: 121, city: "Delhi", state: "Delhi", cuisines: ["Punjabi", "North Indian"], mealTypes: ["Dinner", "Starters", "Main Course"], diet: "Non-Veg", priceFrom: 899, verified: true, image: img("photo-1567188040759-fb8a883dc6d8", 500) },
  { id: "vl-12", name: "Sattvik Bhojan", tiers: ["Gold", "Platinum"], rating: 4.7, reviews: 167, city: "Lucknow", state: "Uttar Pradesh", cuisines: ["North Indian", "South Indian"], mealTypes: ["Breakfast", "Lunch", "Main Course", "Desserts"], diet: "Veg", priceFrom: 1100, verified: true, image: img("photo-1601050690597-df0568f70950", 500) },
  // Placeholder specialists so the home page's Chaat / Beverage / Decor service
  // cards land on a populated catalog (each card deep-links to /vendors filtered
  // by the matching cuisine). Dummy data for now — swap for real onboarded
  // vendors as the categories fill out.
  { id: "vl-16", name: "Chowk Chaat Bhandar", tiers: ["Silver"], rating: 4.8, reviews: 176, city: "Lucknow", state: "Uttar Pradesh", cuisines: ["Chaat"], mealTypes: ["Starters", "Live Counters"], diet: "Veg", priceFrom: 399, verified: true, image: img("photo-1601050690597-df0568f70950", 500) },
  { id: "vl-17", name: "Bombay Chaat Company", tiers: ["Silver", "Gold"], rating: 4.6, reviews: 132, city: "Mumbai", state: "Maharashtra", cuisines: ["Chaat"], mealTypes: ["Starters", "Live Counters"], diet: "Veg", priceFrom: 449, verified: true, image: img("photo-1606491956689-2ea866880c84", 500) },
  { id: "vl-18", name: "Dilli Chaat Junction", tiers: ["Silver"], rating: 4.7, reviews: 98, city: "Delhi", state: "Delhi", cuisines: ["Chaat"], mealTypes: ["Starters"], diet: "Veg", priceFrom: 379, verified: false, image: img("photo-1601050690597-df0568f70950", 500) },
  { id: "vl-19", name: "Sharbat-e-Awadh", tiers: ["Silver"], rating: 4.7, reviews: 88, city: "Lucknow", state: "Uttar Pradesh", cuisines: ["Beverages"], mealTypes: ["Live Counters"], diet: "Veg", priceFrom: 199, verified: true, image: img("photo-1437418747212-8d9709afab22", 500) },
  { id: "vl-20", name: "MojoBar Live Beverages", tiers: ["Silver", "Gold"], rating: 4.5, reviews: 64, city: "Bengaluru", state: "Karnataka", cuisines: ["Beverages"], mealTypes: ["Live Counters"], diet: "Veg", priceFrom: 249, verified: true, image: img("photo-1437418747212-8d9709afab22", 500) },
  { id: "vl-21", name: "Utsav Decor & Events", tiers: ["Silver", "Gold"], rating: 4.7, reviews: 112, city: "Jaipur", state: "Rajasthan", cuisines: ["Decor"], mealTypes: [], diet: "Veg", priceFrom: 299, verified: true, image: img("photo-1519225421980-715cb0215aed", 500) },
  { id: "vl-22", name: "Bandhan Mandap Decor", tiers: ["Gold", "Platinum"], rating: 4.8, reviews: 143, city: "Delhi", state: "Delhi", cuisines: ["Decor"], mealTypes: [], diet: "Veg", priceFrom: 349, verified: true, image: img("photo-1519225421980-715cb0215aed", 500) },
] as VendorListing[]).map((v) => ({ ...v, sample: true }));

/**
 * Server-authoritative advance notice (in days) for a Single-Stall / Custom
 * order, derived from the vendors it actually involves rather than trusting the
 * client. Mirrors the wizard's `customLeadDays`: the longest `leadDays` among
 * the catalogue vendors whose ids are on the order (each vendor's own value,
 * default 2; same-day stalls contribute 0). Ids are resolved against both the
 * course-level roster (`menuCategories`) and the caterer listings
 * (`vendorListings`). Unrecognised ids are ignored; if none resolve — a legacy
 * client or a tampered payload that stripped the vendors — we fall back to the
 * baseline notice so an order can never be slipped in for same-day by omitting
 * or faking its vendors.
 */
export function customOrderLeadDays(vendorIds: readonly string[]): number {
  let lead = 0;
  let matched = false;
  for (const id of vendorIds) {
    if (!id) continue;
    const v =
      menuCategories
        .flatMap((c) => c.vendors)
        .find((x) => x.id === id) ??
      vendorListings.find((x) => x.id === id);
    if (v) {
      matched = true;
      lead = Math.max(lead, vendorLeadDays(v));
    }
  }
  return matched ? lead : DEFAULT_VENDOR_LEAD_DAYS;
}

/* ───────────────────────────────────────────────────────────────────────
   MY BOOKINGS — customer booking history & status.
─────────────────────────────────────────────────────────────────────── */

export type BookingStatus = "Confirmed" | "Pending" | "Completed" | "Cancelled";

export interface Booking {
  id: string;
  occasion: string;
  date: string;
  /** Meal period the feast is served at (Breakfast / Lunch / Dinner). Absent on
   *  legacy orders saved before serving time was captured. */
  mealTime?: string;
  /** Exact serving clock time as a 24-hour `HH:MM` string, when the guest set
   *  one alongside the meal period. Absent when only the meal was chosen. */
  eventTime?: string;
  /** Food (diet) preference the guest declared — "Pure Veg" / "Non-veg" / "Both".
   *  Absent on legacy orders saved before it was captured. */
  foodPreference?: string;
  guests: number;
  vendor: string;
  city: string;
  amount: number;
  paid: number;
  status: BookingStatus;
  /** Transaction / reference ID of the online payment (UPI/QR), when the guest
   *  settled money at booking time. Absent for COD / "connect" (nothing paid). */
  paymentRef?: string;
  /** Referral code this feast was booked with (when a partner referred it). */
  referralCode?: string;
  /** Display name of the referring partner, resolved at booking time. */
  referrerName?: string;
  /** Which kind of partner referred it — "planner" | "individual". */
  referrerType?: string;
}

export const myBookings: Booking[] = [
  { id: "BHJ-24871", occasion: "Wedding", date: "12 Dec 2026", guests: 500, vendor: "Awadhi Royal Caterers", city: "Lucknow", amount: 674500, paid: 168625, status: "Confirmed" },
  { id: "BHJ-24655", occasion: "Engagement", date: "28 Nov 2026", guests: 150, vendor: "Nawabi Dawat", city: "Lucknow", amount: 179850, paid: 0, status: "Pending" },
  { id: "BHJ-23998", occasion: "Birthday Party", date: "05 Aug 2026", guests: 80, vendor: "Spice Symphony", city: "Lucknow", amount: 87920, paid: 87920, status: "Completed" },
  { id: "BHJ-23541", occasion: "Corporate Event", date: "18 Jul 2026", guests: 200, vendor: "Tandoor Tales", city: "Delhi", amount: 179800, paid: 0, status: "Cancelled" },
];

/* ───────────────────────────────────────────────────────────────────────
   PARTNER WITH US — value props, benefits, steps, partner types.
─────────────────────────────────────────────────────────────────────── */

export interface PartnerBenefit {
  title: string;
  description: string;
  icon: string;
}

export const partnerBenefits: PartnerBenefit[] = [
  { title: "More Bookings", description: "Reach customers planning feasts and celebrations near you.", icon: "chart" },
  { title: "Zero Upfront Cost", description: "List your menu free. Pay nothing to join the marketplace.", icon: "tag" },
  { title: "Verified-Vendor Badge", description: "Earn trust with a Bhojpatra verification badge on your profile.", icon: "shield" },
  { title: "Marketing Exposure", description: "Get featured across our homepage, search & social channels.", icon: "megaphone" },
  { title: "Quality Leads", description: "Receive enquiries matched to your cuisine, city & capacity.", icon: "target" },
  { title: "Easy Dashboard", description: "Manage menus, bookings & earnings from one simple panel.", icon: "chart" },
];

export interface PartnerStep {
  n: string;
  title: string;
  description: string;
}

export const partnerSteps: PartnerStep[] = [
  { n: "1", title: "Join", description: "Sign up and tell us about your business in minutes." },
  { n: "2", title: "Get Verified", description: "Upload KYC docs — we verify GST & FSSAI quickly." },
  { n: "3", title: "Start Receiving Bookings", description: "Go live, list your menu and win new customers." },
];

export interface PartnerType {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  icon: string;
}

export const partnerTypes: PartnerType[] = [
  { id: "vendor", title: "Caterer / Food Vendor", subtitle: "List your menus & win bookings", description: "Caterers and famous food vendors who serve customers directly.", icon: "bowl" },
  { id: "planner", title: "Event Planner", subtitle: "Refer business, earn commission", description: "Planners who bring clients and refer feast bookings to Bhojpatra.", icon: "doc" },
  { id: "individual", title: "Individual Referrer", subtitle: "Refer & earn", description: "Anyone who refers customers and earns on confirmed bookings.", icon: "people" },
  { id: "venue", title: "Venue Owner", subtitle: "GST No. required", description: "Banquet halls & venues partnering for in-house catering.", icon: "columns" },
];

export interface PartnerVoice {
  id: string;
  name: string;
  business: string;
  businessHi: string;
  quote: string;
  quoteHi: string;
  /** Headline result shown as a chip on the card, e.g. "3× bookings". */
  metric: string;
  metricHi: string;
  avatar: string;
}

export const partnerVoices: PartnerVoice[] = [
  {
    id: "pv-1",
    name: "Ramesh Yadav",
    business: "Caterer · Lucknow",
    businessHi: "कैटरर · लखनऊ",
    quote:
      "Within two seasons on Bhojpatra we went from word-of-mouth to a full wedding calendar. The leads actually match our cuisine and capacity.",
    quoteHi:
      "Bhojpatra पर दो सीज़न के भीतर हम मुँह-ज़बानी प्रचार से भरे हुए वेडिंग कैलेंडर तक पहुँच गए। लीड सच में हमारे व्यंजन और क्षमता से मेल खाती हैं।",
    metric: "3× bookings in 6 months",
    metricHi: "6 महीनों में 3 गुना बुकिंग",
    avatar: "/avatars/t-4.jpg",
  },
  {
    id: "pv-2",
    name: "Meera Kapoor",
    business: "Event Planner · Delhi",
    businessHi: "इवेंट प्लानर · दिल्ली",
    quote:
      "I pass my client feasts to Bhojpatra and the payout lands before I have even filed the paperwork. My clients get better menus, I earn on every booking.",
    quoteHi:
      "मैं अपने क्लाइंट की दावतें Bhojpatra को सौंपती हूँ और कागज़ी काम पूरा होने से पहले ही भुगतान आ जाता है। क्लाइंट को बेहतर मेन्यू मिलता है, मुझे हर बुकिंग पर कमाई।",
    metric: "₹1.2L earned in referrals",
    metricHi: "रेफरल से ₹1.2 लाख की कमाई",
    avatar: "/avatars/t-5.jpg",
  },
  {
    id: "pv-3",
    name: "Suresh Chandel",
    business: "Venue Owner · Kanpur",
    businessHi: "वेन्यू मालिक · कानपुर",
    quote:
      "Our banquet hall used to sit empty on weekdays. In-house catering through Bhojpatra changed that — and the dashboard makes every payout transparent.",
    quoteHi:
      "हमारा बैंक्वेट हॉल कार्यदिवसों में खाली रहता था। Bhojpatra के ज़रिए इन-हाउस कैटरिंग ने यह बदल दिया — और डैशबोर्ड हर भुगतान को पारदर्शी बनाता है।",
    metric: "40% more weekday events",
    metricHi: "कार्यदिवसों में 40% ज़्यादा आयोजन",
    avatar: "/avatars/t-6.jpg",
  },
];

export interface PartnerFaq {
  q: string;
  qHi: string;
  a: string;
  aHi: string;
}

export const partnerFaqs: PartnerFaq[] = [
  {
    q: "How much does it cost to join?",
    qHi: "जुड़ने में कितना खर्च आता है?",
    a: "Nothing. Listing is completely free — there is no joining fee, no subscription and no charge for leads. We earn a small commission only on bookings that actually confirm.",
    aHi: "कुछ नहीं। लिस्टिंग पूरी तरह मुफ़्त है — कोई जॉइनिंग फीस, सब्सक्रिप्शन या लीड शुल्क नहीं। हम केवल पुष्ट होने वाली बुकिंग पर छोटा कमीशन लेते हैं।",
  },
  {
    q: "How quickly do I get verified?",
    qHi: "वेरिफिकेशन में कितना समय लगता है?",
    a: "Upload your KYC documents (GST and FSSAI where applicable) and our team typically verifies your profile within 24–48 hours. You go live the moment verification completes.",
    aHi: "अपने KYC दस्तावेज़ (जहाँ लागू हो GST और FSSAI) अपलोड करें — हमारी टीम आमतौर पर 24–48 घंटों में आपकी प्रोफ़ाइल वेरिफाई कर देती है। वेरिफिकेशन पूरा होते ही आप लाइव हो जाते हैं।",
  },
  {
    q: "When and how do I get paid?",
    qHi: "भुगतान कब और कैसे मिलता है?",
    a: "Confirmed bookings turn payable the moment your event completes. Earnings, active payouts, due amounts and dates are all tracked live on your partner dashboard.",
    aHi: "इवेंट पूरा होते ही पुष्ट बुकिंग भुगतान-योग्य हो जाती है। कमाई, सक्रिय भुगतान, बकाया राशि और तिथियाँ — सब कुछ आपके पार्टनर डैशबोर्ड पर लाइव दिखता है।",
  },
  {
    q: "Who can become a partner?",
    qHi: "पार्टनर कौन बन सकता है?",
    a: "Caterers and food vendors, event planners, individual referrers and venue owners. Venue partnerships need a GST number; individual referrers just need a phone number to start.",
    aHi: "कैटरर और फूड वेंडर, इवेंट प्लानर, इंडिविजुअल रेफरर और वेन्यू मालिक। वेन्यू पार्टनरशिप के लिए GST नंबर चाहिए; इंडिविजुअल रेफरर को शुरू करने के लिए सिर्फ़ फ़ोन नंबर चाहिए।",
  },
  {
    q: "Do I have to work exclusively with Bhojpatra?",
    qHi: "क्या मुझे सिर्फ़ Bhojpatra के साथ ही काम करना होगा?",
    a: "No. There is no lock-in and no exclusivity clause — keep serving your own clients and channels. Bhojpatra simply becomes one more source of quality bookings.",
    aHi: "नहीं। कोई लॉक-इन या एक्सक्लूसिविटी शर्त नहीं है — अपने क्लाइंट और चैनल पहले की तरह चलाते रहें। Bhojpatra बस क्वालिटी बुकिंग का एक और ज़रिया बन जाता है।",
  },
];

/* ───────────────────────────────────────────────────────────────────────
   VENDOR DASHBOARD — booking requests, calendar, earnings, notifications.
─────────────────────────────────────────────────────────────────────── */

export type RequestStatus = "New" | "Accepted" | "Declined";

export interface BookingRequest {
  id: string;
  customer: string;
  occasion: string;
  date: string;
  guests: number;
  city: string;
  estValue: number;
  status: RequestStatus;
}

export const vendorBookingRequests: BookingRequest[] = [
  { id: "REQ-7781", customer: "Ankit Sharma", occasion: "Wedding", date: "12 Dec 2026", guests: 500, city: "Lucknow", estValue: 674500, status: "New" },
  { id: "REQ-7765", customer: "Priya Verma", occasion: "Reception", date: "20 Dec 2026", guests: 300, city: "Lucknow", estValue: 404700, status: "New" },
  { id: "REQ-7702", customer: "Rahul Gupta", occasion: "Corporate Event", date: "02 Jan 2027", guests: 180, city: "Kanpur", estValue: 215820, status: "Accepted" },
  { id: "REQ-7688", customer: "Sneha Singh", occasion: "Engagement", date: "15 Nov 2026", guests: 120, city: "Lucknow", estValue: 161880, status: "Accepted" },
  { id: "REQ-7654", customer: "Imran Khan", occasion: "Birthday Party", date: "30 Oct 2026", guests: 60, city: "Lucknow", estValue: 80940, status: "Declined" },
];

export interface VendorStat {
  label: string;
  value: string;
  sub: string;
  icon: string;
}

export const vendorStats: VendorStat[] = [
  { label: "Total Earnings", value: "₹18.4L", sub: "+12% this month", icon: "wallet" },
  { label: "Confirmed Bookings", value: "34", sub: "8 upcoming", icon: "calendar" },
  { label: "New Requests", value: "2", sub: "Awaiting response", icon: "bell" },
  { label: "Profile Rating", value: "4.9", sub: "412 reviews", icon: "star" },
];

export interface EarningRow {
  id: string;
  event: string;
  date: string;
  amount: number;
  status: "Settled" | "Advance Received" | "Pending";
}

export const vendorEarnings: EarningRow[] = [
  { id: "BHJ-24871", event: "Wedding · 500 pax", date: "12 Dec 2026", amount: 674500, status: "Advance Received" },
  { id: "BHJ-24655", event: "Engagement · 150 pax", date: "28 Nov 2026", amount: 179850, status: "Pending" },
  { id: "BHJ-23998", event: "Birthday · 80 pax", date: "05 Aug 2026", amount: 87920, status: "Settled" },
  { id: "BHJ-23541", event: "Corporate · 200 pax", date: "18 Jul 2026", amount: 179800, status: "Settled" },
];

/** Confirmed events keyed by ISO date for the order calendar (July 2026). */
export const vendorCalendarEvents: { date: string; label: string }[] = [
  { date: "2026-07-12", label: "Wedding · 500" },
  { date: "2026-07-18", label: "Corporate · 200" },
  { date: "2026-07-24", label: "Reception · 300" },
  { date: "2026-07-05", label: "Birthday · 80" },
];

export interface VendorNotification {
  id: string;
  message: string;
  time: string;
  unread: boolean;
}

export const vendorNotifications: VendorNotification[] = [
  { id: "n1", message: "New booking request from Ankit Sharma (Wedding, 500 pax).", time: "2 min ago", unread: true },
  { id: "n2", message: "Payment advance of ₹1,68,625 received for BHJ-24871.", time: "1 hr ago", unread: true },
  { id: "n3", message: "Your profile passed FSSAI re-verification. Badge active.", time: "Yesterday", unread: false },
  { id: "n4", message: "Reminder: Reception event on 24 Jul, 300 guests.", time: "2 days ago", unread: false },
];

/* ───────────────────────────────────────────────────────────────────────
   VENDOR REGISTRATION — cuisine & counter options for the onboarding form.
─────────────────────────────────────────────────────────────────────── */

export const registrationCuisines: string[] = [
  "North Indian", "South Indian", "Chinese", "Continental",
  "Mughlai", "Punjabi", "Bengali",
  // Speciality vendor types the /vendors catalog filters on (sweets houses,
  // chaat / beverage / decor partners, Baina Box mithai) — so a specialist can
  // categorise themselves exactly as customers browse them.
  "Sweets", "Baina Boxes", "Chaat", "Beverages", "Decor",
];

/** The full add-on / counter / service vocabulary a vendor can declare they
 *  offer — the SAME list the /book wizard's "Extras" step sells to customers,
 *  so the two can never drift. Derived from `addOns` (id + display fields), the
 *  single source of truth. */
export const vendorOfferings = addOns.map((a) => ({
  id: a.id,
  name: a.name,
  nameHi: a.nameHi,
  icon: a.icon,
  /** Platform default price — prefilled as the vendor's own rate. */
  price: a.price,
  /** true = per plate, false = flat event fee. */
  perPlate: a.perPlate,
  category: a.category ?? "counter",
}));

/** Display names of every offering (live counters + services), used by the
 *  registration wizard's chip picker. */
export const registrationCounters: string[] = vendorOfferings.map((o) => o.name);

/** Stable ids of every offering — the allow-list the menu API validates against. */
export const vendorOfferingIds: string[] = vendorOfferings.map((o) => o.id);

/**
 * Catering categories — the offering types the customer frontend actually
 * sells, so a vendor can declare their business in the exact terms customers
 * browse. Each entry mirrors one customer-facing surface:
 *   • full-catering — the Silver / Gold / Platinum feast package cards
 *   • single-stall  — the "Single Stall · One Vendor" custom package card
 *   • live-stall    — the /book wizard's dedicated "Live Stall" step
 *   • baina-box     — the home "Baina Box" section (/vendors?q=Baina+Box)
 *   • essential     — the Essential tier of /service-packages (service-only)
 * Vendors pick theirs in the registration wizard's Menu step and in the
 * dashboard Menu Builder; the ids are the allow-list the vendor APIs validate
 * against (`cateringCategoryIds`).
 */
export interface CateringCategory {
  id: string;
  name: string;
  nameHi: string;
  icon: string;
  /** One-line description shown under the pick chip. */
  blurb: string;
  blurbHi: string;
}

export const cateringCategories: CateringCategory[] = [
  {
    id: "full-catering",
    name: "Full Catering",
    nameHi: "फुल कैटरिंग",
    icon: "bowl",
    blurb: "Complete multi-course feasts — Silver, Gold & Platinum packages.",
    blurbHi: "पूरे मल्टी-कोर्स भोज — सिल्वर, गोल्ड और प्लैटिनम पैकेज।",
  },
  {
    id: "single-stall",
    name: "Single Stall",
    nameHi: "सिंगल स्टॉल",
    icon: "flame",
    blurb: "One stall, one vendor — custom menus for any occasion.",
    blurbHi: "एक स्टॉल, एक वेंडर — किसी भी अवसर के लिए कस्टम मेन्यू।",
  },
  {
    id: "live-stall",
    name: "Live Stall",
    nameHi: "लाइव स्टॉल",
    icon: "chef",
    blurb: "Made-to-order stations cooked in front of guests.",
    blurbHi: "मेहमानों के सामने बनने वाले लाइव स्टेशन।",
  },
  {
    id: "baina-box",
    name: "Baina Box",
    nameHi: "बैना बॉक्स",
    icon: "gift",
    blurb: "Premium sweet & gifting boxes for weddings and functions.",
    blurbHi: "शादियों और आयोजनों के लिए प्रीमियम मिठाई और गिफ्ट बॉक्स।",
  },
  {
    id: "essential",
    name: "Essential Service",
    nameHi: "एसेंशियल सर्विस",
    icon: "cutlery",
    blurb: "Serving crew, buffet setup & essentials for small functions.",
    blurbHi: "छोटे आयोजनों के लिए सर्विस स्टाफ, बुफे सेटअप और ज़रूरी सामान।",
  },
];

/** Stable catering-category ids — the allow-list the vendor APIs accept. */
export const cateringCategoryIds: string[] = cateringCategories.map(
  (c) => c.id,
);

/** Catering categories a catalog listing serves — the /vendors category lens.
 *  Live vendors declare theirs (`serviceCategories`); curated seeds derive
 *  from what the listing already shows: full feasts from meal-period coverage,
 *  live stalls from the Live Counters course, Baina from the Baina Boxes
 *  speciality, and any food stall qualifies as a Single Stall. Hi-tea and
 *  Essential Service are declared-only (no seed heuristic). */
export function listingCateringCategories(v: VendorListing): string[] {
  if (v.serviceCategories?.length) return v.serviceCategories;
  const cats: string[] = [];
  if (["Breakfast", "Lunch", "Dinner"].some((m) => v.mealTypes.includes(m)))
    cats.push("full-catering");
  if (v.mealTypes.length) cats.push("single-stall");
  if (v.mealTypes.includes("Live Counters")) cats.push("live-stall");
  if (v.cuisines.includes("Baina Boxes")) cats.push("baina-box");
  return cats;
}

/** Add-on counters & services a catalog listing runs — the /vendors "Add-ons"
 *  lens, drawn from the same vocabulary the /book wizard's Extras step sells
 *  (`addOns` / `vendorOfferings`). Live vendors declare theirs (`offerings`);
 *  curated seeds derive from what the listing already shows: a live-counter
 *  caterer runs the live station, a chaat / beverage / decor specialist runs
 *  their namesake counter, and a dessert menu implies the sweets counter. */
export function listingOfferings(v: VendorListing): string[] {
  if (v.offerings?.length) return v.offerings;
  const ids: string[] = [];
  if (v.mealTypes.includes("Live Counters")) ids.push("live");
  if (v.cuisines.includes("Chaat")) ids.push("chaat");
  if (v.cuisines.includes("Beverages")) ids.push("mocktail", "coffee");
  if (v.cuisines.includes("Decor")) ids.push("decor");
  if (v.mealTypes.includes("Desserts") || v.cuisines.includes("Sweets"))
    ids.push("dessert");
  return ids;
}

/* ───────────────────────────────────────────────────────────────────────
   GALLERY — a stack of real-event / signature-dish photos used by the
   <Gallery> section. The first seven feed the scroll-driven "fan-out"
   cluster; the full list feeds the staggered grid below it.
─────────────────────────────────────────────────────────────────────── */

export interface GalleryItem {
  /** Stable key + alt text. */
  title: string;
  titleHi: string;
  /** Short overline shown in the hover overlay (e.g. "Wedding · 500 pax"). */
  caption: string;
  captionHi: string;
  image: string;
}

export const galleryItems: GalleryItem[] = [
  { title: "Royal Wedding Feast", titleHi: "शाही शादी का भोज", caption: "Wedding · 500 pax", captionHi: "शादी · 500 लोग", image: img("photo-1414235077428-338989a2e8c0", 700) },
  { title: "Live Chaat Station", titleHi: "लाइव चाट स्टेशन", caption: "Street-food counter", captionHi: "स्ट्रीट-फ़ूड काउंटर", image: img("photo-1606491956689-2ea866880c84", 700) },
  { title: "Dum Biryani Handi", titleHi: "दम बिरयानी हांडी", caption: "Most loved · main", captionHi: "सबसे पसंदीदा · मेन", image: img("photo-1563379091339-03b21ab4a4f8", 700) },
  { title: "Mandap & Mehndi", titleHi: "मंडप और मेहंदी", caption: "Haldi · Mehndi", captionHi: "हल्दी · मेहंदी", image: img("photo-1546069901-ba9599a7e63c", 700) },
  { title: "Paneer Butter Masala", titleHi: "पनीर बटर मसाला", caption: "Bestseller · main", captionHi: "बेस्टसेलर · मेन", image: img("photo-1631452180519-c014fe946bc7", 700) },
  { title: "Corporate Gala", titleHi: "कॉर्पोरेट गाला", caption: "Corporate · 200 pax", captionHi: "कॉर्पोरेट · 200 लोग", image: img("photo-1517248135467-4c7edcad34c4", 700) },
  { title: "Gulab Jamun Tray", titleHi: "गुलाब जामुन ट्रे", caption: "Sweet pick · dessert", captionHi: "मिठाई · डेज़र्ट", image: img("photo-1601050690597-df0568f70950", 700) },
  { title: "Birthday Celebration", titleHi: "बर्थडे सेलिब्रेशन", caption: "Birthday · 80 pax", captionHi: "बर्थडे · 80 लोग", image: img("photo-1530103862676-de8c9debad1d", 700) },
  { title: "Reception Buffet", titleHi: "रिसेप्शन बुफ़े", caption: "Reception · 300 pax", captionHi: "रिसेप्शन · 300 लोग", image: img("photo-1565557623262-b51c2513a641", 700) },
  { title: "Butter Naan Basket", titleHi: "बटर नान बास्केट", caption: "Trending · breads", captionHi: "ट्रेंडिंग · ब्रेड", image: img("photo-1585937421612-70a008356fbe", 700) },
];
