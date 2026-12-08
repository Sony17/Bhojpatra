/**
 * Platform commission — validation, default resolution, rupee maths.
 *
 * Run with `npx tsx --test src/lib/vendorCommission.test.ts`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_COMMISSION_PERCENT,
  VENDOR_COMMISSION_SETTINGS_KEY,
  commissionFor,
  commissionPercentError,
  describeVendorCommission,
  formatCommissionPercent,
  maxAdvanceFor,
  normalizeCommissionSettings,
  parseCommissionPercent,
  resolveCommissionPercent,
  vendorPayoutFor,
} from "./vendorCommission";

test("defaults: 5% under the vendorCommission settings key", () => {
  assert.equal(DEFAULT_COMMISSION_PERCENT, 5);
  assert.equal(VENDOR_COMMISSION_SETTINGS_KEY, "vendorCommission");
  assert.deepEqual(normalizeCommissionSettings(null), { defaultPercent: 5 });
  assert.deepEqual(normalizeCommissionSettings({}), { defaultPercent: 5 });
  assert.deepEqual(normalizeCommissionSettings({ defaultPercent: 99 }), { defaultPercent: 5 });
  assert.deepEqual(normalizeCommissionSettings({ defaultPercent: 7.5 }), { defaultPercent: 7.5 });
  assert.deepEqual(normalizeCommissionSettings({ defaultPercent: 0 }), { defaultPercent: 0 });
});

test("5% of ₹29,900 is ₹1,495", () => {
  assert.equal(commissionFor(29_900, 5), 1_495);
});

test("commission rounds to whole rupees and never exceeds the amount", () => {
  assert.equal(commissionFor(999, 5), 50); // 49.95 → 50
  assert.equal(commissionFor(1_010, 2.5), 25); // 25.25 → 25
  assert.equal(commissionFor(10_000, 0), 0);
  assert.equal(commissionFor(0, 5), 0);
  assert.equal(commissionFor(-500, 5), 0);
  assert.equal(commissionFor(100, 50), 50);
});

test("vendor's own % wins, else the platform default", () => {
  assert.equal(resolveCommissionPercent(undefined, 5), 5);
  assert.equal(resolveCommissionPercent(null, 6), 6);
  assert.equal(resolveCommissionPercent(8, 5), 8);
  assert.equal(resolveCommissionPercent(0, 5), 0); // 0% is a real choice
  assert.equal(resolveCommissionPercent(80, 5), 5); // invalid stored value ignored
});

test("validation: 0–50, up to 2 decimals", () => {
  for (const ok of [0, 5, "5", "7.5", 12.25, 50, "0.01"]) {
    assert.equal(commissionPercentError(ok), null, String(ok));
  }
  for (const bad of [-1, 50.01, 51, "abc", "", null, undefined, "5.123", "1e1", {}]) {
    assert.ok(commissionPercentError(bad), String(bad));
  }
  assert.equal(parseCommissionPercent("7.50"), 7.5);
  assert.equal(parseCommissionPercent("60"), null);
});

test("payout = amount − commission − advance, never below 0", () => {
  assert.deepEqual(vendorPayoutFor(29_900, 5, 0), { commission: 1_495, payout: 28_405 });
  assert.deepEqual(vendorPayoutFor(29_900, 5, 10_000), { commission: 1_495, payout: 18_405 });
  assert.deepEqual(vendorPayoutFor(29_900, 5, 29_900), { commission: 1_495, payout: 0 });
});

test("an advance can't exceed amount − commission", () => {
  assert.equal(maxAdvanceFor(29_900, 5), 28_405);
  assert.equal(maxAdvanceFor(10_000, 0), 10_000);
});

test("labels", () => {
  assert.equal(formatCommissionPercent(5), "5%");
  assert.equal(formatCommissionPercent(7.5), "7.5%");
  assert.equal(describeVendorCommission(undefined, 5), "5% (platform default)");
  assert.equal(describeVendorCommission(7.5, 5), "7.5%");
});
