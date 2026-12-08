/**
 * Which services a vendor opted into at onboarding — the helper the vendor
 * dashboard gates every service-specific surface with.
 *
 * Run with `npx tsx --test src/lib/vendorServices.test.ts`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  feastTierRates,
  hasAnyService,
  isServiceOpted,
  optedServices,
  serviceSummaries,
  splitCounters,
  tablewareLabel,
  type VendorServicesInput,
} from "@/lib/vendorServices";

const dish = { name: "Dal", diet: "veg" } as never;
const plated = (n = 1): VendorServicesInput["menu"] =>
  [{ categoryId: "main", items: Array.from({ length: n }, () => dish) }] as never;

test("single-service vendor: stall-only sees only Single Stall", () => {
  const r = optedServices({ serviceCategories: ["single-stall"] });
  assert.deepEqual(r.ids, ["stall"]);
  assert.equal(r.source, "declared");
  assert.deepEqual(r.categories, ["single-stall"]);
});

test("declared selection wins over leftover data for a skipped service", () => {
  const r = optedServices({
    serviceCategories: ["single-stall"],
    menu: plated(3), // plated dishes are shared with Single Stall, not Feast
    bainaBoxes: [{ id: "b" }] as never,
    counters: [{ id: "c" }] as never,
    cutleryTier: "Premium" as never,
  });
  assert.deepEqual(r.ids, ["stall"]);
});

test("multi-service vendor: Feast + Baina, in handover order", () => {
  const r = optedServices({ serviceCategories: ["baina-box", "full-catering"], cateringComponents: { counters: false, extras: false, essentials: false, addons: false } as never });
  assert.deepEqual(r.ids, ["feast", "baina"]);
  assert.deepEqual(r.categories, ["full-catering", "baina-box"]);
});

test("Feast components follow the recorded toggles and only exist under Feast", () => {
  const r = optedServices({
    serviceCategories: ["full-catering"],
    cateringComponents: { counters: true, extras: false, essentials: false, addons: true } as never,
  });
  assert.deepEqual(r.ids, ["feast", "counters", "addons"]);
  // Components recorded but Feast not chosen -> not shown.
  const s = optedServices({
    serviceCategories: ["single-stall"],
    cateringComponents: { counters: true, extras: true, essentials: true, addons: true } as never,
  });
  assert.deepEqual(s.ids, ["stall"]);
});

test("Feast vendor predating cateringComponents: components only with data", () => {
  const r = optedServices({ serviceCategories: ["full-catering"], counters: [{ id: "c" }] as never });
  assert.deepEqual(r.ids, ["feast", "counters"]);
});

test("legacy `live-stall` / `essential` categories map to Counters / Essentials", () => {
  assert.deepEqual(optedServices({ serviceCategories: ["live-stall", "essential"] }).ids, ["counters", "essentials"]);
});

test("unknown category ids are ignored (falls back to inference)", () => {
  const r = optedServices({ serviceCategories: ["nonsense"], bainaBoxes: [{ id: "b" }] as never });
  assert.equal(r.source, "inferred");
  assert.deepEqual(r.ids, ["baina"]);
});

test("legacy vendor with no selection: inferred from what they sell", () => {
  const r = optedServices({
    menu: plated(2),
    stallConfig: { categories: ["chaat"] } as never,
    bainaBoxes: [{ id: "b" }] as never,
    customOfferings: [{ id: "x" }] as never,
    essentialService: {} as never,
  });
  assert.equal(r.source, "inferred");
  assert.deepEqual(r.ids, ["feast", "stall", "baina", "extras", "essentials"]);
});

test("empty / null input resolves to no services", () => {
  for (const v of [null, undefined, {}, { menu: [{ categoryId: "main", items: [] }] as never }]) {
    assert.deepEqual(optedServices(v).ids, []);
  }
});

test("isServiceOpted / hasAnyService", () => {
  const v = { serviceCategories: ["baina-box"] };
  assert.equal(isServiceOpted(v, "baina"), true);
  assert.equal(isServiceOpted(v, "feast"), false);
  assert.equal(hasAnyService(optedServices(v), "feast", "baina"), true);
  assert.equal(hasAnyService(optedServices(v), "feast", "stall"), false);
});

/* ── QA 4 Dec 2026 (B8): summaries derive from what the wizard saved ─────── */

// "QA Flow Caterers 0412": Feast Silver 799 / Gold 1299, Chaat stall, one live
// counter (Chaat Station) + one feast extra (Mocktail & Juice Bar) — both in
// the SAME `counters` array, as the wizard saves them — Package A tableware,
// 4 essentials picks, Baina 1/2 kg + 1 kg.
const qaVendor = {
  serviceCategories: ["full-catering", "single-stall", "baina-box"],
  cateringComponents: { counters: true, extras: true, essentials: true, addons: true },
  priceFrom: 799,
  goldRate: 1299,
  menu: plated(2),
  stallConfig: { categories: ["chaat"], categoryPricing: { chaat: { fixedPerPlate: 199 } } },
  bainaBoxes: [{ id: "b1" }, { id: "b2" }],
  counters: [
    { id: "chaat", name: "Chaat Station", price: 80 },
    { id: "mocktail", price: 65 },
  ],
  cutleryTier: "essential",
  essentialService: { perGuest: 100, includes: ["a", "b", "c", "d"] },
} as never;

test("splitCounters files feast extras apart from live counters", () => {
  const { live, extras } = splitCounters((qaVendor as { counters: never }).counters);
  assert.deepEqual(live.map((c) => c.id), ["chaat"]);
  assert.deepEqual(extras.map((c) => c.id), ["mocktail"]);
});

test("extras saved in counters (no customOfferings) still opt the vendor in", () => {
  const r = optedServices({
    serviceCategories: ["full-catering"],
    counters: [{ id: "mocktail" }] as never,
  });
  assert.deepEqual(r.ids, ["feast", "extras"]);
});

test("serviceSummaries match the QA vendor's saved data", () => {
  const s = serviceSummaries(qaVendor);
  const by = Object.fromEntries(s.map((x) => [x.key, x]));
  assert.deepEqual(s.map((x) => x.key), ["feast", "stall", "baina", "counters", "extras", "addons", "essentials"]);
  assert.ok(s.every((x) => x.configured), "every saved service is configured");
  assert.equal(by.counters.detail, "1 Active Counter");
  assert.equal(by.extras.detail, "Mocktail & Juice Bar");
  assert.equal(by.addons.detail, "Tableware: Package A · Eco Disposables");
  assert.match(by.feast.detail, /^Silver ₹799 · Gold ₹1,299 · 2 Dishes$/);
  assert.match(by.stall.detail, /₹199\/plate/);
  assert.match(by.essentials.detail, /^4 Inclusions · ₹100\/guest$/);
});

test("feastTierRates labels each tier with its own rate", () => {
  assert.equal(feastTierRates({ priceFrom: 799, goldRate: 1299 }), "Silver ₹799 · Gold ₹1,299");
  assert.equal(feastTierRates({ priceFrom: 799 }), "Silver ₹799");
  assert.equal(tablewareLabel("premium"), "Package C · Bone China Crockery");
});
