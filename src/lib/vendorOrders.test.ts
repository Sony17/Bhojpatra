/**
 * Vendor-side order helpers (QA 4 Dec 2026: B14 review brief, B15 accept
 * refresh, accepted-but-unpaid label).
 *
 * Run with `npx tsx --test src/lib/vendorOrders.test.ts`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyVendorOrderUpdate,
  bucketVendorOrders,
  vendorOrderBrief,
  vendorOrderStatusLabel,
  type VendorOrderSummary,
} from "@/lib/vendorOrders";

const base = (over: Partial<VendorOrderSummary> = {}): VendorOrderSummary =>
  ({
    id: "BHJ-QJG2LH3973",
    customer: "QA",
    phone: "",
    occasion: "Birthday",
    date: "20 Dec 2026",
    guests: 100,
    city: "Lucknow",
    amount: 29900,
    paid: 0,
    paymentMethod: "upi",
    status: "Pending",
    createdAt: "",
    ...over,
  }) as VendorOrderSummary;

// The QA order as the Single Stall wizard stores it.
const qaOrder = base({
  service: { id: "essential", name: "Essential Service", price: 10000 },
  invoice: {
    packageName: "Single Stall — Chaat",
    lines: [
      { label: "Chaat menu (₹199/plate × 100)", amount: 19900 },
      { label: "Service — Essential Service (₹100/guest × 100)", amount: 10000 },
    ],
    menu: [{ heading: "Chaat", items: "Suji Golgappa, Aloo Tikki" }],
  } as never,
});

test("brief shows the stall at its per-plate rate, never the service total", () => {
  const b = vendorOrderBrief(qaOrder);
  assert.equal(b.packageName, "Single Stall — Chaat");
  assert.equal(b.perPlate, 199);
  assert.deepEqual(b.menu, [{ heading: "Chaat", dishes: ["Suji Golgappa", "Aloo Tikki"] }]);
  assert.deepEqual(b.services, [{ name: "Essential Service", rate: 100, unit: "guest", total: 10000 }]);
  assert.deepEqual(b.extras, []);
});

test("brief: feast menu joined with · splits into dishes; extras keep per-plate rate", () => {
  const b = vendorOrderBrief(
    base({
      invoice: {
        packageName: "Gold",
        lines: [
          { label: "Gold by QA (₹1,299/plate × 100)", amount: 129900 },
          { label: "Mocktail & Juice Bar — QA (₹65/plate × 100)", amount: 6500 },
          { label: "Lawn — venue booking fee", amount: 5000 },
        ],
        menu: [{ heading: "Main", items: "Dal · Paneer" }],
      } as never,
    }),
  );
  assert.equal(b.perPlate, 1299);
  assert.deepEqual(b.menu[0].dishes, ["Dal", "Paneer"]);
  assert.deepEqual(b.extras, [{ name: "Mocktail & Juice Bar — QA", rate: 65, unit: "plate", total: 6500 }]);
  assert.equal(b.services.length, 0);
});

test("brief without an invoice: service is a total, not the package", () => {
  const b = vendorOrderBrief(base({ service: { id: "s", name: "Essential Service", price: 10000 } }));
  assert.equal(b.packageName, "");
  assert.deepEqual(b.services, [{ name: "Essential Service", total: 10000 }]);
});

test("accept moves the order from pending to confirmed immediately (flag-only)", () => {
  const before = { ...bucketVendorOrders([qaOrder]), pendingPayout: 0 };
  assert.equal(before.pending.length, 1);
  const after = applyVendorOrderUpdate(before, { ...qaOrder, vendorAcknowledged: true });
  assert.equal(after.pending.length, 0);
  assert.equal(after.confirmed.length, 1);
  assert.equal(after.confirmed[0].status, "Pending", "status is never changed by accept");
  assert.equal(after.pendingPayout, 0);
});

test("decline drops the order out of the pipeline", () => {
  const before = bucketVendorOrders([qaOrder]);
  const after = applyVendorOrderUpdate(before, { ...qaOrder, vendorDeclined: true });
  assert.equal(after.pending.length, 0);
  assert.equal(after.confirmed.length, 0);
  assert.equal(after.cancelled.length, 1);
});

test("vendor label: accepted but unpaid is not 'Confirmed'", () => {
  assert.equal(vendorOrderStatusLabel({ status: "Pending", vendorAcknowledged: true }), "Accepted · awaiting advance");
  assert.equal(vendorOrderStatusLabel({ status: "Confirmed", vendorAcknowledged: true }), "Confirmed");
  assert.equal(vendorOrderStatusLabel({ status: "Pending" }), "Awaiting your confirmation");
});
