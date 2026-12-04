"use client";

import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

/**
 * Editable "Company" pages (About Us, Careers, Terms & Privacy, Refund Policy)
 * and the Contact-page business details (client hook).
 *
 * The content is persisted in the database via `/api/content/pages` (GET public,
 * PUT/DELETE admin). This module is the client-side access layer: the footer,
 * the public Company/Contact pages and the admin editors all read the live
 * content through `useSiteContent()` / `useSitePage()`, and the admin editors
 * write it via `saveSiteContent()`. A module-level cache is shared across every
 * component and refreshed from the API on first mount, so a page renders the
 * seed defaults on the server / first paint and swaps to the stored content
 * once it loads — and every subscriber re-renders the moment an admin saves.
 *
 * Types, seed defaults and `reconcile` live in the server-safe `sitePagesData`
 * module (shared with the API route) and are re-exported here so existing
 * imports from `@/lib/sitePages` keep working unchanged.
 */

import {
  DEFAULT_SITE_CONTENT,
  reconcile,
  type SiteContent,
  type SitePage,
} from "@/lib/sitePagesData";

export * from "@/lib/sitePagesData";

import {
  OFFLINE_SAVE_MESSAGE,
  isNetworkError,
  saveErrorMessage,
} from "@/lib/saveErrors";

const ENDPOINT = "/api/content/pages";

/* ── Shared client cache (fetch once, notify all subscribers) ─────────────── */

let cache: SiteContent = DEFAULT_SITE_CONTENT;
let loaded = false;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const l of listeners) l();
}

/** Load the live content from the API once, caching + notifying on success. */
function ensureLoaded(): void {
  if (loaded || inflight) return;
  inflight = fetch(ENDPOINT, { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((json: { content?: Partial<SiteContent> } | null) => {
      if (json?.content) cache = reconcile(json.content);
      loaded = true;
      emit();
    })
    .catch(() => {
      /* offline — keep the default snapshot */
    })
    .finally(() => {
      inflight = null;
    });
}

/* ── Server seed (no defaults → stored-content flash) ─────────────────────── */

/** Stored content read on the server by the root layout. Rendered on the server
 *  and the first client paint, so the page never shows the seed defaults and
 *  then swaps to the admin-edited copy once the API answers. */
const SeedContext = createContext<SiteContent | null>(null);

export function SiteContentSeed({
  initial,
  children,
}: {
  initial: SiteContent;
  children: ReactNode;
}) {
  // Client only: prime the shared cache once so later subscribers (and any
  // section mounted after navigation) skip the refetch. Never touched on the
  // server, where module state would be shared across requests.
  if (typeof window !== "undefined" && !loaded) {
    cache = initial;
    loaded = true;
  }
  return createElement(SeedContext.Provider, { value: initial }, children);
}

/** Persist the next content (admin) and notify every subscriber. Optimistic:
 *  the cache updates immediately so the live site reflects the edit at once. */
export async function saveSiteContent(next: SiteContent): Promise<void> {
  const previous = cache;
  const previousLoaded = loaded;
  cache = next;
  loaded = true;
  emit();
  try {
    const res = await fetch(ENDPOINT, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    if (!res.ok) {
      throw new Error(await saveErrorMessage(res));
    }
    const json = (await res.json().catch(() => null)) as
      | { content?: Partial<SiteContent> }
      | null;
    if (json?.content) {
      cache = reconcile(json.content);
      emit();
    }
  } catch (err) {
    // Not stored: put the live copy back so nothing shows an edit that a
    // reload would silently undo.
    cache = previous;
    loaded = previousLoaded;
    emit();
    throw isNetworkError(err) ? new Error(OFFLINE_SAVE_MESSAGE) : err;
  }
}

/** Reset the Company pages + contact details back to the seed content (admin). */
export async function resetSiteContent(): Promise<void> {
  let res: Response;
  try {
    res = await fetch(ENDPOINT, { method: "DELETE" });
  } catch {
    throw new Error(OFFLINE_SAVE_MESSAGE);
  }
  if (!res.ok) throw new Error(await saveErrorMessage(res));
  cache = DEFAULT_SITE_CONTENT;
  loaded = true;
  emit();
}

/** Read the live site content. Re-renders when the API loads or an admin saves. */
export function useSiteContent(): SiteContent {
  const seed = useContext(SeedContext);
  const [, force] = useState(0);
  useEffect(() => {
    const rerender = () => force((n) => n + 1);
    listeners.add(rerender);
    ensureLoaded();
    return () => {
      listeners.delete(rerender);
    };
  }, []);
  return loaded ? cache : (seed ?? cache);
}

/** Convenience: a single page by slug (undefined if not found). */
export function useSitePage(slug: string): SitePage | undefined {
  return useSiteContent().pages.find((p) => p.slug === slug);
}
