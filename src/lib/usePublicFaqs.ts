"use client";

import { useEffect, useState } from "react";
import type { FaqPlacement } from "@/lib/admin/types";
import { defaultFaqs, type PublicFaq } from "@/lib/faqDefaults";

const TIMEOUT_MS = 8000;

// One request per place per page load, shared by every component asking.
const cache = new Map<FaqPlacement, Promise<PublicFaq[] | null>>();

function isPublicFaq(v: unknown): v is PublicFaq {
  const f = v as PublicFaq;
  return !!f && typeof f.id === "string" && typeof f.question === "string" && typeof f.answer === "string";
}

function fetchFaqs(placement: FaqPlacement): Promise<PublicFaq[] | null> {
  let p = cache.get(placement);
  if (!p) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    p = fetch(`/api/content?kind=faq&placement=${placement}`, {
      cache: "no-store",
      signal: ctrl.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) =>
        Array.isArray(json?.items) && json.items.every(isPublicFaq)
          ? (json.items as PublicFaq[])
          : null,
      )
      .catch(() => null)
      .finally(() => clearTimeout(timer));
    // A failed load may be retried on the next mount.
    p.then((items) => {
      if (!items) cache.delete(placement);
    });
    cache.set(placement, p);
  }
  return p;
}

/**
 * The admin-managed FAQs for one place. Starts with the built-in FAQs (first
 * paint, slow network) and keeps them on any error, so it is never blank by
 * accident; an empty list only comes from admin hiding every FAQ there.
 * `enabled: false` defers the request (e.g. until the chat opens).
 */
export function usePublicFaqs(placement: FaqPlacement, enabled = true): PublicFaq[] {
  const [items, setItems] = useState<PublicFaq[]>(() => defaultFaqs(placement));
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void fetchFaqs(placement).then((loaded) => {
      if (active && loaded) setItems(loaded);
    });
    return () => {
      active = false;
    };
  }, [placement, enabled]);
  return items;
}
