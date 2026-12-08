import { test } from "node:test";
import assert from "node:assert/strict";
import { indianMobile10, matchAccountByPhone } from "./phoneLogin";
import type { UserRecord } from "./users";

const u = (id: string, phone?: string, extra: Partial<UserRecord> = {}): UserRecord => ({
  id,
  email: `${id}@x.in`,
  role: "customer",
  passwordHash: "x",
  createdAt: "2026-01-01T00:00:00.000Z",
  phone,
  ...extra,
});

test("indianMobile10 normalizes E.164 and local formats", () => {
  assert.equal(indianMobile10("+919876543210"), "9876543210");
  assert.equal(indianMobile10("098765 43210"), "9876543210");
  assert.equal(indianMobile10("+14155550100"), "");
  assert.equal(indianMobile10(undefined), "");
});

test("matches the single account holding the number", () => {
  const r = matchAccountByPhone([u("a", "9876543210"), u("b", "9123456789")], "+919876543210");
  assert.equal(r.kind, "one");
  assert.equal(r.kind === "one" && r.user.id, "a");
});

test("no account → none; shared number → many", () => {
  assert.equal(matchAccountByPhone([u("a", "9123456789")], "+919876543210").kind, "none");
  assert.equal(
    matchAccountByPhone([u("a", "9876543210"), u("b", "+91 98765-43210")], "+919876543210").kind,
    "many",
  );
});

test("admins and deleted accounts never match", () => {
  assert.equal(
    matchAccountByPhone([u("a", "9876543210", { role: "admin" })], "+919876543210").kind,
    "none",
  );
  assert.equal(
    matchAccountByPhone([u("a", "9876543210", { deletedAt: "2026-02-01" })], "+919876543210").kind,
    "none",
  );
});
