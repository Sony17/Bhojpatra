import { test } from "node:test";
import assert from "node:assert/strict";
import { optimizedImg } from "./optimizedImg";

test("CMS media goes through the optimiser with a responsive srcSet", () => {
  const o = optimizedImg("/api/content/media/m/abc123", "100vw");
  assert.match(o.src, /^\/_next\/image\?url=%2Fapi%2Fcontent%2Fmedia%2Fm%2Fabc123&w=\d+&q=75$/);
  assert.ok(o.srcSet && o.srcSet.split(",").length > 2, "several widths offered");
  assert.equal(o.sizes, "100vw");
});

test("inline data: URIs and unknown hosts stay untouched", () => {
  assert.deepEqual(optimizedImg("data:image/png;base64,AAAA", "100vw"), { src: "data:image/png;base64,AAAA" });
  assert.deepEqual(optimizedImg("https://example.com/a.jpg", "100vw"), { src: "https://example.com/a.jpg" });
});

test("missing image gives an empty src", () => {
  assert.deepEqual(optimizedImg(undefined, "100vw"), { src: "" });
});
