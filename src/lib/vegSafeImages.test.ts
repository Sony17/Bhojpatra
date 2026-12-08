/**
 * Stock / fallback imagery must be veg-safe (QA audit 4 Dec 2026: a Pure Veg
 * caterer's card showed a meat-skewer cover, its Chaat Station a salad with
 * boiled eggs, and its Live Tandoor idea suggested Seekh Kebab).
 *
 * Run with `npx tsx --test src/lib/vegSafeImages.test.ts`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  addOns,
  comparisonVendors,
  menuCategories,
  packages,
  vendorListings,
} from "./data";
import { DEFAULT_STALL_TILE_IMAGES } from "./stallTileImages";
import {
  DEFAULT_VENDOR_IMAGE,
  DISH_PLACEHOLDER,
  LEGACY_DEFAULT_VENDOR_IMAGES,
  STALL_PLACEHOLDER,
  hasOwnVendorPhoto,
  isStockVendorImage,
  normalizeVendorImage,
  vendorCardPhoto,
} from "./photoLinks";
import {
  NON_VEG_STOCK_PHOTOS,
  VEG_SAFE_LOCAL_IMAGES,
  VEG_SAFE_STOCK_PHOTOS,
  isNonVegStockImage,
  isVegSafeImage,
  stockPhotoId,
} from "./vegSafeImages";
import { LIVE_STATION_IDEAS, mentionsNonVeg, stationIdeasFor } from "./stationIdeas";
import { withDefaultCover, type LiveVendorRecord } from "./vendorMenus";

const assertVegSafe = (label: string, src: string | undefined) =>
  assert.ok(isVegSafeImage(src), `${label}: ${src} is not on the veg-safe allow-list`);

/* ── The allow-list itself ─────────────────────────────────────────────── */

test("veg allow-list and non-veg list never overlap", () => {
  const nonVeg = new Set(NON_VEG_STOCK_PHOTOS);
  for (const id of VEG_SAFE_STOCK_PHOTOS) assert.ok(!nonVeg.has(id), id);
});

test("every allow-listed local image exists under public/", () => {
  for (const p of VEG_SAFE_LOCAL_IMAGES) {
    assert.ok(existsSync(join(process.cwd(), "public", p)), `missing public${p}`);
  }
});

test("isVegSafeImage: allow-list only — unknown stock ids and the meat shots are rejected", () => {
  const u = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=600&q=70`;
  assert.equal(isVegSafeImage(u("photo-1601050690597-df0568f70950")), true);
  assert.equal(isVegSafeImage(u("photo-1555939594-58d7cb561ad1")), false); // meat skewers
  assert.equal(isVegSafeImage(u("photo-1490645935967-10de6ba17061")), false); // boiled eggs
  assert.equal(isVegSafeImage(u("photo-9999999999999-000000000000")), false); // never checked
  assert.equal(isVegSafeImage("/landing/catering/lc_chaat.jpg"), true);
  assert.equal(isVegSafeImage("/landing/catering/lc_bbq.jpg"), false);
  assert.equal(isVegSafeImage(""), false);
  assert.equal(isNonVegStockImage(u("photo-1555939594-58d7cb561ad1")), true);
  assert.equal(stockPhotoId("/x.jpg"), null);
});

/* ── B10: vendor cover fallback ────────────────────────────────────────── */

test("B10: the vendor cover fallback and the photo placeholders are veg-safe", () => {
  assertVegSafe("DEFAULT_VENDOR_IMAGE", DEFAULT_VENDOR_IMAGE);
  assertVegSafe("DISH_PLACEHOLDER", DISH_PLACEHOLDER);
  assertVegSafe("STALL_PLACEHOLDER", STALL_PLACEHOLDER);
});

test("B10: the legacy meat-platter cover reads as 'no cover' everywhere", () => {
  for (const legacy of LEGACY_DEFAULT_VENDOR_IMAGES) {
    assert.ok(isNonVegStockImage(legacy), "the legacy default is the meat shot");
    assert.equal(isStockVendorImage(legacy), true);
    assert.equal(normalizeVendorImage(legacy), DEFAULT_VENDOR_IMAGE);
    assert.equal(vendorCardPhoto(legacy), DEFAULT_VENDOR_IMAGE);
    assert.equal(hasOwnVendorPhoto(legacy), false);
  }
  assert.equal(isStockVendorImage(DEFAULT_VENDOR_IMAGE), true);
  assert.equal(hasOwnVendorPhoto(DEFAULT_VENDOR_IMAGE), false);
  assert.equal(normalizeVendorImage(undefined), DEFAULT_VENDOR_IMAGE);
  const own = "/api/vendor/photo/abc";
  assert.equal(normalizeVendorImage(own), own);
  assert.equal(hasOwnVendorPhoto(own), true);
});

test("B10: a stored record with the legacy cover reads back with the placeholder (record + approved snapshot)", () => {
  const legacy = LEGACY_DEFAULT_VENDOR_IMAGES[0];
  const rec = {
    id: "qa-flow-0412",
    business: "QA Flow Caterers 0412",
    image: legacy,
    dietaryOffering: "veg",
    moderation: "Pending",
    approvedSnapshot: { business: "QA Flow Caterers 0412", image: legacy },
  } as unknown as LiveVendorRecord;
  const out = withDefaultCover(rec);
  assert.equal(out.image, DEFAULT_VENDOR_IMAGE);
  assert.equal(out.approvedSnapshot?.image, DEFAULT_VENDOR_IMAGE);
  // A vendor's own cover is untouched, and an unchanged record is the same object.
  const mine = { ...rec, image: "/api/vendor/photo/x", approvedSnapshot: undefined } as LiveVendorRecord;
  assert.equal(withDefaultCover(mine), mine);
});

/* ── B2 + audit: stock photos on counters, tiles, seed caterers ────────── */

test("B2: every counter / extras catalog photo is veg-safe (shown on Pure Veg kitchens too)", () => {
  for (const a of addOns) assertVegSafe(`addOns.${a.id}`, a.image);
  assert.equal(addOns.find((a) => a.id === "chaat")?.image, "/landing/catering/lc_chaat.jpg");
});

test("stall-type tile defaults are veg-safe", () => {
  for (const [id, src] of Object.entries(DEFAULT_STALL_TILE_IMAGES)) assertVegSafe(`tile.${id}`, src);
});

test("feast package photos are veg-safe", () => {
  for (const p of packages) assertVegSafe(`package.${p.id}`, p.image);
});

test("veg seed caterers and all-veg seed stalls wear a veg-safe photo", () => {
  for (const v of vendorListings) if (v.diet === "Veg") assertVegSafe(`listing.${v.id}`, v.image);
  for (const v of comparisonVendors) {
    if (v.badges.includes("Pure Veg")) assertVegSafe(`comparison.${v.id}`, v.image);
  }
  for (const c of menuCategories) {
    for (const s of c.vendors) {
      if (s.items.every((i) => i.diet !== "non-veg")) assertVegSafe(`stall.${c.id}/${s.id}`, s.image);
    }
  }
});

/* ── B2: station ideas follow the kitchen's diet ───────────────────────── */

test("B2: a Pure Veg kitchen is offered no meat / egg station ideas", () => {
  const ideas = stationIdeasFor(LIVE_STATION_IDEAS, "veg");
  assert.ok(ideas.length > 0);
  for (const idea of ideas) {
    for (const d of idea.spread ?? []) {
      assert.notEqual(d.diet, "non-veg", `${idea.name}: ${d.name}`);
      assert.ok(!mentionsNonVeg(d.name), `${idea.name}: ${d.name}`);
    }
    assert.ok(!mentionsNonVeg(idea.desc), `${idea.name}: ${idea.desc}`);
    assert.ok(!mentionsNonVeg(idea.mDesc), `${idea.name}: ${idea.mDesc}`);
    assert.equal("veg" in idea, false, "the veg variant is not passed on");
  }
  // The tandoor idea stays — as its veg variant.
  const tandoor = ideas.find((i) => i.id === "live");
  assert.ok(tandoor);
  assert.ok(tandoor.spread?.some((d) => d.name === "Tandoori Paneer Tikka"));
  assert.ok(!tandoor.spread?.some((d) => /seekh/i.test(d.name)));
});

test("B2: a veg idea without its own variant drops non-veg dishes and rebuilds the text", () => {
  const ideas = stationIdeasFor(
    [
      { icon: "x", name: "Grill", mName: "Grill", rate: 1, desc: "Chicken Tikka & Paneer.", mDesc: "Chicken, Paneer", spread: [{ name: "Chicken Tikka", diet: "non-veg" }, { name: "Paneer Tikka" }] },
      { icon: "x", name: "Fish Fry", mName: "Fish", rate: 1, desc: "Fish.", mDesc: "Fish", spread: [{ name: "Amritsari Fish", diet: "non-veg" }] },
    ],
    "veg",
  );
  assert.deepEqual(ideas.map((i) => i.name), ["Grill"]);
  assert.equal(ideas[0].desc, "Paneer Tikka.");
  assert.deepEqual(ideas[0].spread, [{ name: "Paneer Tikka" }]);
});

test("B2: veg & non-veg kitchens (or none picked yet) keep the full ideas", () => {
  for (const offering of ["both", "non-veg", undefined] as const) {
    const ideas = stationIdeasFor(LIVE_STATION_IDEAS, offering);
    assert.equal(ideas.length, LIVE_STATION_IDEAS.length);
    assert.ok(ideas.find((i) => i.id === "live")?.spread?.some((d) => d.name === "Seekh Kebab"));
  }
});
