"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Device-local wishlist of caterers and venues. No login needed — it lives in
 * localStorage, and every heart / header badge / the /wishlist page stays in
 * sync through one in-tab event plus the cross-tab `storage` event.
 */
export type WishlistKind = "vendor" | "venue";

export type WishlistItem = {
  /** `${kind}:${id}` — unique across kinds. */
  key: string;
  kind: WishlistKind;
  id: string;
  name: string;
  href: string;
  image?: string;
  subtitle?: string;
  addedAt: number;
};

const STORAGE_KEY = "bhojpatra:wishlist:v1";
const EVENT = "bhojpatra:wishlist-change";
const EMPTY: WishlistItem[] = [];

let cacheRaw: string | null = null;
let cache: WishlistItem[] = EMPTY;

function read(): WishlistItem[] {
  if (typeof window === "undefined") return EMPTY;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return EMPTY;
  }
  if (raw === cacheRaw) return cache;
  cacheRaw = raw;
  try {
    const parsed = raw ? JSON.parse(raw) : [];
    cache = Array.isArray(parsed) ? (parsed as WishlistItem[]) : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function write(items: WishlistItem[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    /* storage full / blocked — the heart simply doesn't stick */
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export const wishlistKey = (kind: WishlistKind, id: string) => `${kind}:${id}`;

export function useWishlist() {
  const items = useSyncExternalStore(subscribe, read, () => EMPTY);

  const has = useCallback(
    (kind: WishlistKind, id: string) => items.some((i) => i.key === wishlistKey(kind, id)),
    [items],
  );

  const remove = useCallback((key: string) => {
    write(read().filter((i) => i.key !== key));
  }, []);

  const toggle = useCallback((item: Omit<WishlistItem, "key" | "addedAt">) => {
    const key = wishlistKey(item.kind, item.id);
    const current = read();
    write(
      current.some((i) => i.key === key)
        ? current.filter((i) => i.key !== key)
        : [{ ...item, key, addedAt: Date.now() }, ...current],
    );
  }, []);

  return { items, count: items.length, has, toggle, remove };
}
