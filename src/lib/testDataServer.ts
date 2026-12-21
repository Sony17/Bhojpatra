/**
 * Server side of the Prod / Test data views (rules in src/lib/testData.ts).
 *
 * Each request's view comes from the `bp_view` cookie (set by the Prod | Test
 * switch in the admin header); without it the view is Prod. List screens call
 * `forDataView(rows, isTest)`: Prod keeps the real rows, Test keeps the test
 * rows.
 *
 * Only DISPLAY reads filter. Writes, id generation, duplicate checks,
 * server-side pricing and a user's own dashboard keep reading the full
 * tables, so no row is ever overwritten, orphaned or lost.
 */
import { cookies } from "next/headers";
import { readSingleton, testDataSources, writeSingleton } from "@/lib/store";
import {
  DATA_VIEW_COOKIE,
  DEFAULT_TEST_DATA_SETTINGS,
  buildTestIndex,
  parseDataView,
  parseEmailList,
  type DataView,
  type TestDataSettings,
  type TestIndex,
} from "@/lib/testData";

export const TEST_DATA_SETTINGS_KEY = "test-data";

export async function readTestDataSettings(): Promise<TestDataSettings> {
  const stored = await readSingleton<TestDataSettings>(TEST_DATA_SETTINGS_KEY);
  return {
    ...DEFAULT_TEST_DATA_SETTINGS,
    ...stored,
    extraEmails: parseEmailList(stored?.extraEmails ?? []),
    keepEmails: parseEmailList(stored?.keepEmails ?? []),
  };
}

export async function writeTestDataSettings(settings: TestDataSettings): Promise<void> {
  await writeSingleton(TEST_DATA_SETTINGS_KEY, settings);
  cache = null;
}

/** Build the index from the current tables and lists (uncached). */
export async function buildCurrentTestIndex(
  settings?: TestDataSettings,
): Promise<TestIndex> {
  const s = settings ?? (await readTestDataSettings());
  return buildTestIndex(await testDataSources(), s);
}

// Every list read needs the index. 60 s is short enough that a new test signup
// moves to the Test view quickly; a list change applies on this instance at
// once and on every other within a minute.
const TTL_MS = 60_000;
let cache: { at: number; index: TestIndex | null } | null = null;
let inflight: Promise<TestIndex | null> | null = null;

/** The cached index, or null if it couldn't be built (DB hiccup). */
export async function testIndex(): Promise<TestIndex | null> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.index;
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const index = await buildCurrentTestIndex();
      cache = { at: Date.now(), index };
      return index;
    } catch (err) {
      console.error("Test data: could not build the index", err);
      return null;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/** This request's view: "test" only when the browser chose it. */
export async function currentDataView(): Promise<DataView> {
  return parseDataView((await cookies()).get(DATA_VIEW_COOKIE)?.value);
}

export async function dataViewIndex(): Promise<{ view: DataView; index: TestIndex | null }> {
  const [view, index] = await Promise.all([currentDataView(), testIndex()]);
  return { view, index };
}

/** Rows for this request's view: real rows in Prod, test rows in Test. If the
 *  index is unavailable, Prod shows everything and Test shows nothing. */
export async function forDataView<T>(
  rows: T[],
  isTest: (index: TestIndex, row: T) => boolean,
): Promise<T[]> {
  const { view, index } = await dataViewIndex();
  if (!index) return view === "test" ? [] : rows;
  const wantTest = view === "test";
  return rows.filter((r) => isTest(index, r) === wantTest);
}

/** The public roster (/api/menu shape) for this request's view. Display only:
 *  server-side pricing reads the full roster. */
export async function forDataViewCategories<
  C extends { vendors: { id: string }[] },
>(categories: C[]): Promise<C[]> {
  const { view, index } = await dataViewIndex();
  if (!index) return view === "test" ? categories.map((c) => ({ ...c, vendors: [] })) : categories;
  const wantTest = view === "test";
  return categories.map((c) => ({
    ...c,
    vendors: c.vendors.filter((v) => index.vendorId(v.id) === wantTest),
  }));
}
