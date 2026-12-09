/**
 * Server-side order re-pricing — every order type the booking POST accepts,
 * and the tampered-amount case that must never re-price.
 *
 * Run with `npx tsx --test src/lib/orderPricing.test.ts`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { MIN_GUESTS } from "./bookingPricing";
import {
  addOns,
  vendorListings,
  type MenuCategory,
  type ServicePackage,
} from "./data";
import {
  amountMatches,
  feastPackageFloor,
  gstRatesFromMenu,
  packageGuestRange,
  parseFeastPricingClaim,
  parseVenuePricingClaim,
  priceBainaLines,
  priceFeastClaim,
  priceVenueClaim,
  parseServicePricingClaim,
  priceServiceClaim,
  quoteService,
  serviceBandFor,
  serviceBandTable,
  serviceGuestBounds,
  serviceNoticeDays,
  type FeastCatalog,
  type FeastPricingClaim,
} from "./orderPricing";
import type { BookableVenue } from "./venues";
import { vendorEssentialPackage, VENDOR_ESSENTIAL_SERVICE_ID } from "./vendorListingRules";

const vendor = (id: string, perPlate: number, extra: Record<string, unknown> = {}) =>
  ({ id, name: id, perPlate, items: [{ id: `${id}-0`, name: "dish" }], ...extra }) as unknown as MenuCategory["vendors"][number];

const categories = [
  {
    id: "starters",
    name: "Starters",
    vendors: [
      vendor("v-a", 100, { gstRate: 5, tierPerPlate: { Gold: 150 } }),
      vendor("v-cat", 0, { gstRate: 5 }),
    ],
  },
  { id: "main", name: "Main", vendors: [vendor("v-b", 200, { gstRate: 5 }), vendor("v-cat", 0, { gstRate: 5 })] },
  { id: "live", name: "Live", vendors: [vendor("v-18", 50, { gstRate: 18 })] },
] as unknown as MenuCategory[];

const services = [
  { id: "essential", priceMin: 100, perPlate: true },
  { id: "flat", priceMin: 5000, perPlate: false },
] as unknown as ServicePackage[];

const catalog: FeastCatalog = { categories, services };

const claim = (over: Partial<FeastPricingClaim> = {}): FeastPricingClaim => ({
  packageId: "silver",
  courses: {},
  addOns: {},
  serviceId: "",
  catererId: "",
  venueFee: 0,
  couponCode: "",
  ...over,
});

const priced = (c: FeastPricingClaim, guests: number, d = {}) => {
  const r = priceFeastClaim(c, guests, catalog, d);
  assert.ok(r.ok, r.ok ? "" : r.reason);
  return r.quote;
};

test("silver feast: base + band uplift per course vendor + 5% vendor GST", () => {
  const q = priced(claim({ courses: { starters: ["v-a"], main: ["v-b"] } }), 100);
  // (799 base + 100 + 200) × 100 = 109,900; GST 5% = 5,495.
  assert.equal(q.perPlate, 1099);
  assert.equal(q.subtotal, 109_900);
  assert.equal(q.foodGstRate, 5);
  assert.equal(Math.round(q.grandTotal), 115_395);
});

test("gold feast bills the vendor's own Gold rate", () => {
  const q = priced(claim({ packageId: "gold", courses: { starters: ["v-a"] } }), 200);
  assert.equal(q.perPlate, 1199 + 150);
});

test("highest vendor GST wins across a multi-vendor feast", () => {
  const q = priced(claim({ packageId: "gold", courses: { starters: ["v-a"], live: ["v-18"] } }), 150);
  assert.equal(q.foodGstRate, 18);
});

test("counters, service package and venue fee join the ladder", () => {
  const counter = addOns.find((a) => a.id === "pan")!;
  const q = priced(
    claim({
      courses: { starters: ["v-a"] },
      addOns: { pan: [vendorListings[0].id] },
      serviceId: "essential",
      venueFee: 10_000,
    }),
    100,
  );
  assert.equal(q.addOnsTotal, counter.price * 100);
  assert.equal(q.serviceTotal, 100 * 100);
  const taxable = 899 * 100 + counter.price * 100 + 10_000 + 10_000;
  assert.equal(q.taxable, taxable);
  assert.equal(q.grandTotal, taxable * 1.05);
});

test("coupon and referral come off the catering base only", () => {
  const q = priced(claim({ courses: { starters: ["v-a"] }, serviceId: "flat" }), 100, {
    coupon: { percent: 10, cap: 5000 },
    referralPercent: 2,
  });
  assert.equal(q.couponDiscount, 5000); // 10% of 89,900, capped at 5,000
  assert.equal(q.referralDiscount, 1798);
  assert.equal(q.taxable, 89_900 - 5000 - 1798 + 5000);
});

test("caterer-only feast bills the caterer's own tier rate, no uplift", () => {
  const c = claim({ catererId: "v-cat", courses: { starters: ["v-cat"], main: ["v-cat"] } });
  const r = priceFeastClaim(c, 100, { ...catalog, catererRates: { Silver: 899 } });
  assert.ok(r.ok);
  assert.equal(r.quote.catererOnly, true);
  assert.equal(r.quote.perPlate, 899);
  // A second vendor on any course drops back to base + uplift.
  const mixed = priceFeastClaim(
    claim({ catererId: "v-cat", courses: { starters: ["v-a"], main: ["v-cat"] } }),
    100,
    { ...catalog, catererRates: { Silver: 899 } },
  );
  assert.ok(mixed.ok);
  assert.equal(mixed.quote.catererOnly, false);
  assert.equal(mixed.quote.perPlate, 799 + 100);
});

test("a claim naming something off the catalogue never prices", () => {
  const bad = [
    claim({ courses: { starters: ["ghost"] } }), // vendor not on the course
    claim({ courses: { chinese: ["v-a"] } }), // course not on Silver
    claim({ serviceId: "nope" }),
    claim({ addOns: { "free-lunch": [vendorListings[0].id] } }),
    claim({ addOns: { pan: ["not-a-listing"] } }),
  ];
  for (const c of bad) assert.equal(priceFeastClaim(c, 100, catalog).ok, false);
});

test("tampered amount: ₹1 for a 100-guest Silver feast is rejected; rounding is not", () => {
  const q = priced(claim({ courses: { starters: ["v-a"], main: ["v-b"] } }), 100);
  assert.equal(amountMatches(1, q.grandTotal), false);
  assert.equal(amountMatches(Math.round(q.grandTotal) - 50, q.grandTotal), false);
  assert.equal(amountMatches(Math.round(q.grandTotal), q.grandTotal), true);
  assert.equal(amountMatches(Math.round(q.grandTotal) + 1, q.grandTotal), true);
  assert.equal(amountMatches(Number.NaN, q.grandTotal), false);
});

test("claim parsing: only fixed tiers, deduped ids, venue fee clamped", () => {
  assert.equal(parseFeastPricingClaim({ packageId: "custom" }), null);
  assert.equal(parseFeastPricingClaim(null), null);
  const c = parseFeastPricingClaim({
    packageId: "gold",
    courses: { starters: ["a", "a", 3, ""] },
    venueFee: -500,
  });
  assert.deepEqual(c?.courses, { starters: ["a"] });
  assert.equal(c?.venueFee, 0);
});

test("claim-less (mobile) tier order: package floor at the caterer's GST", () => {
  const floor = feastPackageFloor({
    packageId: "silver",
    guests: 100,
    vendorIds: ["v-a"],
    gstRates: gstRatesFromMenu(categories),
  });
  assert.equal(Math.round(floor.grandTotal), 83_895); // 799 × 100 × 1.05
  const unknown = feastPackageFloor({
    packageId: "gold",
    guests: 150,
    vendorIds: [],
    gstRates: new Map(),
  });
  assert.equal(Math.round(unknown.grandTotal), Math.round(1199 * 150 * 1.18));
});

test("package guest ranges", () => {
  assert.deepEqual(packageGuestRange("silver"), [10, 300]);
  assert.deepEqual(packageGuestRange("gold"), [150, 10_000]);
  assert.deepEqual(packageGuestRange("platinum"), [10, 50_000]);
});

test("venue: space prices × units + rooms + 18% GST", () => {
  const venue = {
    id: "v1",
    name: "Hall",
    capacity: "100 – 500",
    price: 90_000,
    spaces: [
      { key: "banquet", price: 90_000 },
      { key: "lawn", price: 50_000, units: 2 },
      { key: "rooms", price: 3000, units: 5 },
    ],
  } as unknown as BookableVenue;
  const ok = priceVenueClaim(venue, { spaceIds: ["banquet"], roomCount: 0 });
  assert.ok(ok.ok);
  assert.equal(ok.total, 106_200);
  const lawns = priceVenueClaim(venue, parseVenuePricingClaim({ spaceIds: ["lawn-1", "lawn-2"], roomCount: 9 })!);
  assert.ok(lawns.ok);
  // 2 lawns + rooms capped at the 5 the venue has.
  assert.equal(lawns.subtotal, 100_000 + 5 * 3000);
  assert.equal(priceVenueClaim(venue, { spaceIds: ["ballroom"], roomCount: 0 }).ok, false);
  assert.equal(priceVenueClaim(venue, { spaceIds: [], roomCount: 0 }).ok, false);
  assert.equal(amountMatches(1, ok.ok ? ok.total : 0), false);
});

test("baina: box price × qty from the published list only", () => {
  const prices = new Map([
    ["b0-half", 450],
    ["b0-full", 850],
  ]);
  const r = priceBainaLines(prices, [
    { id: "b0-half", qty: 2 },
    { id: "b0-full", qty: 1 },
  ]);
  assert.deepEqual(r, { ok: true, total: 1750 });
  assert.deepEqual(priceBainaLines(prices, []), { ok: false, reason: "empty" });
  assert.deepEqual(priceBainaLines(prices, [{ id: "b9-half", qty: 1 }]), {
    ok: false,
    reason: "unknown-box",
  });
  assert.deepEqual(priceBainaLines(prices, [{ id: "b0-half", qty: 0 }]), {
    ok: false,
    reason: "bad-qty",
  });
});

/* ── Vendor service booked on its own ─────────────────────────────────── */

const adminBands = [
  { minGuests: 50, maxGuests: 100 },
  { minGuests: 101, maxGuests: 300 },
  { minGuests: 301, maxGuests: null },
];

test("service: the vendor's own band prices, else their rate on the admin bands", () => {
  const own = serviceBandTable(
    {
      perGuest: 120,
      includes: ["Crew"],
      guestTiers: [
        { minGuests: 101, maxGuests: 300, price: 100 },
        { minGuests: 50, maxGuests: 100, price: 150 },
      ],
    },
    adminBands,
  );
  assert.deepEqual(own, [
    { minGuests: 50, maxGuests: 100, price: 150 },
    { minGuests: 101, maxGuests: 300, price: 100 },
  ]);
  const flat = serviceBandTable({ perGuest: 120, includes: ["Crew"] }, adminBands);
  assert.deepEqual(
    flat.map((b) => b.price),
    [120, 120, 120],
  );
  assert.deepEqual(serviceBandTable({ perGuest: 120, includes: ["Crew"] }, []), [
    { minGuests: MIN_GUESTS, maxGuests: null, price: 120 },
  ]);
});

test("service: not bookable without a fixed per-guest price", () => {
  assert.deepEqual(serviceBandTable(null, adminBands), []);
  assert.deepEqual(serviceBandTable({ perGuest: 0, includes: ["Crew"] }, adminBands), []);
  assert.deepEqual(
    serviceBandTable({ perGuest: 0, includes: ["Crew"], onRequest: true }, adminBands),
    [],
  );
  assert.deepEqual(serviceBandTable({ perGuest: 150, includes: [] }, adminBands), []);
});

test("service: only a band that covers the head-count prices it — no neighbour", () => {
  const table = [
    { minGuests: 50, maxGuests: 100, price: 150 },
    { minGuests: 201, maxGuests: 300, price: 100 },
  ];
  assert.equal(serviceBandFor(table, 100)?.price, 150);
  assert.equal(serviceBandFor(table, 201)?.price, 100);
  // A gap, under the first band and over a closed last band: not priced.
  assert.equal(serviceBandFor(table, 150), undefined);
  assert.equal(serviceBandFor(table, 49), undefined);
  assert.equal(serviceBandFor(table, 301), undefined);
  assert.deepEqual(serviceGuestBounds(table), [50, 300]);
  assert.deepEqual(serviceGuestBounds([{ minGuests: 50, maxGuests: null, price: 9 }]), [50, 50_000]);
  assert.equal(serviceGuestBounds([]), null);
});

test("service: band rate × guests + ONE GST line at the vendor's rate", () => {
  const table = [
    { minGuests: 50, maxGuests: 100, price: 150 },
    { minGuests: 101, maxGuests: 300, price: 100 },
  ];
  const q5 = quoteService({ table, guests: 200, gstRate: 5 });
  assert.ok(q5);
  assert.equal(q5.perGuest, 100);
  assert.equal(q5.serviceTotal, 20_000);
  assert.equal(q5.gst, 1000);
  assert.equal(q5.grandTotal, 21_000);
  // Never priceMin × guests: 100 guests sits in the ₹150 band.
  assert.equal(quoteService({ table, guests: 100, gstRate: 18 })?.grandTotal, 17_700);
  assert.equal(quoteService({ table, guests: 100, gstRate: 0 })?.gst, 0);
  assert.equal(quoteService({ table, guests: 301, gstRate: 18 }), null);
});

test("service: claim parsing, guest range, vendor minimum and tampered totals", () => {
  assert.deepEqual(parseServicePricingClaim({ vendorId: " v1 ", serviceId: "vendor-essential" }), {
    vendorId: "v1",
    serviceId: "vendor-essential",
  });
  assert.equal(parseServicePricingClaim({ vendorId: "v1", serviceId: "gold" }), null);
  assert.equal(parseServicePricingClaim({ serviceId: "vendor-essential" }), null);
  assert.equal(parseServicePricingClaim(null), null);

  const vendor = {
    table: [{ minGuests: 50, maxGuests: 300, price: 100 }],
    gstRate: 18 as const,
    minPax: 80,
  };
  const ok = priceServiceClaim(vendor, 120);
  assert.ok(ok.ok);
  assert.equal(Math.round(ok.quote.grandTotal), 14_160);
  assert.equal(amountMatches(14_160, ok.quote.grandTotal), true);
  assert.equal(amountMatches(1_416, ok.quote.grandTotal), false);
  assert.deepEqual(priceServiceClaim(vendor, 60), { ok: false, code: "MIN_GUESTS", bounds: [50, 300] });
  assert.deepEqual(priceServiceClaim(vendor, 400), { ok: false, code: "GUEST_RANGE", bounds: [50, 300] });
  assert.deepEqual(priceServiceClaim({ ...vendor, table: [] }, 120), {
    ok: false,
    code: "UNAVAILABLE",
    bounds: null,
  });
});

test("service: notice is the vendor's lead time in whole days, else the default", () => {
  assert.equal(serviceNoticeDays(72), 3);
  assert.equal(serviceNoticeDays(6), 1);
  assert.equal(serviceNoticeDays(undefined), 2);
  assert.equal(serviceNoticeDays(0), 2);
});

test("a caterer's own crew package prices on a feast, by guest band", () => {
  const crew = vendorEssentialPackage("Cat", {
    perGuest: 60,
    includes: ["Waiters"],
    guestTiers: [
      { minGuests: 50, maxGuests: 150, price: 60 },
      { minGuests: 151, maxGuests: null, price: 45 },
    ],
  })!;
  const withCrew: FeastCatalog = { ...catalog, services: [crew, ...services] };
  const c = claim({ catererId: "v-cat", courses: { starters: ["v-cat"] }, serviceId: VENDOR_ESSENTIAL_SERVICE_ID });
  const small = priceFeastClaim(c, 100, withCrew);
  assert.ok(small.ok);
  assert.equal(small.quote.serviceTotal, 60 * 100);
  const big = priceFeastClaim(c, 200, withCrew);
  assert.ok(big.ok);
  assert.equal(big.quote.serviceTotal, 45 * 200);
  // Without the caterer's package on the catalogue it is refused, never free.
  assert.equal(priceFeastClaim(c, 100, catalog).ok, false);
});
