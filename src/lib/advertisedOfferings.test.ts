import test from "node:test";
import assert from "node:assert/strict";
import { ADVERTISED_GROUPS, isAdvertisedOffering, toggleAdvertised } from "./advertisedOfferings";

test("advertised items have unique, short ids", () => {
  const ids = ADVERTISED_GROUPS.flatMap((g) => g.items.map((i) => i.id));
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.ok(id.length <= 40 && /^also-[a-z0-9-]+$/.test(id), id);
  // Every Event Rental the homepage advertises is offered.
  assert.equal(ADVERTISED_GROUPS.find((g) => g.id === "rentals")!.items.length, 10);
  // All of them fit the listing's custom-offering cap (40) with room to spare.
  assert.ok(ids.length <= 35);
});

test("toggleAdvertised adds and removes, keeping the vendor's own offerings", () => {
  const own = { id: "cust-1", title: "Rangoli", blurb: "" };
  const on = toggleAdvertised([own], "also-tent-and-shamiana");
  assert.deepEqual(on.map((o) => o.title), ["Rangoli", "Tent & Shamiana"]);
  assert.ok(isAdvertisedOffering("also-tent-and-shamiana"));
  assert.deepEqual(toggleAdvertised(on, "also-tent-and-shamiana"), [own]);
  assert.deepEqual(toggleAdvertised([own], "nope"), [own]);
});
