/**
 * What kind of thing each entry in a vendor's `counters[]` is.
 *
 * The onboarding wizard stores THREE different things in `counters[]` — all of
 * them platform add-on ids (`vendorOfferings`):
 *   • Live Food Counters (5E)   — chaat station, pan, live counters, pizza…
 *   • Feast Extras (5F)         — mocktail bar, hi-tea, coffee bar, decor
 *   • Essentials / tableware    — staff, tableware (whole-event services)
 *
 * So `counters.length` is NOT "how many live counters": a vendor with one
 * Chaat Station and a Mocktail bar extra has two entries and ONE live counter.
 * Every surface that says "N counters" (vendor dashboard, onboarding review,
 * admin approvals) must count with {@link liveCounters}.
 *
 * Client-safe, no I/O. The single source for these lists: `vendorServices` and
 * the onboarding `CounterModal` re-export from here.
 */

/** Platform offerings shown under "Feast Extras" (5F). */
export const FEAST_EXTRA_OFFERING_IDS: readonly string[] = ["mocktail", "hi-tea", "coffee", "decor"];

/** Whole-event services that live in Essentials (5G) / Tableware (5H). */
export const ESSENTIAL_OFFERING_IDS: readonly string[] = ["staff", "tableware"];

export function isFeastExtraOffering(id: string): boolean {
  return FEAST_EXTRA_OFFERING_IDS.includes(id);
}

export function isLiveCounterOffering(id: string): boolean {
  return !FEAST_EXTRA_OFFERING_IDS.includes(id) && !ESSENTIAL_OFFERING_IDS.includes(id);
}

/** The vendor's live food counters (paused ones included unless `visibleOnly`). */
export function liveCounters<T extends { id: string; hidden?: boolean }>(
  counters: readonly T[] | undefined,
  opts: { visibleOnly?: boolean } = {},
): T[] {
  return (counters ?? []).filter(
    (c) => isLiveCounterOffering(c.id) && (!opts.visibleOnly || !c.hidden),
  );
}

/** The vendor's Feast Extras (mocktail bar, hi-tea…). */
export function feastExtraCounters<T extends { id: string; hidden?: boolean }>(
  counters: readonly T[] | undefined,
  opts: { visibleOnly?: boolean } = {},
): T[] {
  return (counters ?? []).filter(
    (c) => isFeastExtraOffering(c.id) && (!opts.visibleOnly || !c.hidden),
  );
}
