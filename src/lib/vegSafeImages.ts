/**
 * Veg-safety of the platform's STOCK imagery — the photos Bhojpatra itself
 * picks (counter / extras catalog cards, stall-type tile defaults, seed
 * caterer cards, the vendor cover fallback), as opposed to a vendor's own
 * uploads. A stock photo can land on any kitchen's page, including a Pure Veg
 * one, so it must never show meat, fish or egg.
 *
 * Every stock photo was checked by eye (QA audit, Dec 2026). The rule is an
 * ALLOW-list: a stock photo is veg-safe only when it is listed here — a new
 * Unsplash id is "not veg-safe" until someone looks at it and adds it.
 *
 * Client- and server-safe (no imports).
 */

/** Unsplash photo id in a stock URL (`photo-1601050690597-df0568f70950`). */
export function stockPhotoId(src: string | undefined | null): string | null {
  if (!src) return null;
  const m = /^https:\/\/(?:images|plus)\.unsplash\.com\/(photo-[0-9]+-[0-9a-f]+)/.exec(src);
  return m ? m[1] : null;
}

/** Unsplash stock photos verified to show no meat, fish or egg. */
export const VEG_SAFE_STOCK_PHOTOS: readonly string[] = [
  "photo-1601050690597-df0568f70950", // samosas with green chilli
  "photo-1606491956689-2ea866880c84", // pav with bhaji
  "photo-1567188040759-fb8a883dc6d8", // paneer tikka on a sizzler
  "photo-1631452180519-c014fe946bc7", // paneer butter masala
  "photo-1630383249896-424e482df921", // idli, vada, sambar
  "photo-1585032226651-759b368d7246", // veg noodles
  "photo-1513104890138-7c749659a591", // veg pizza
  "photo-1565299624946-b28f40a0ae38", // veg pizza
  "photo-1473093295043-cdd812d0e601", // pesto pasta salad
  "photo-1578985545062-69928b1d9587", // chocolate cake
  "photo-1546833999-b9f581a1996d", // veg thali
  "photo-1544145945-f90425340c7e", // mocktails
  "photo-1509042239860-f550ce710b93", // coffee
  "photo-1437418747212-8d9709afab22", // drinks / glasses
  "photo-1519225421980-715cb0215aed", // banquet table decor (no food)
  "photo-1517248135467-4c7edcad34c4", // restaurant interior (no food)
  "photo-1556910103-1c02745aae4d", // home kitchen, people cooking (no meat)
];

/**
 * Stock photos that show (or very likely show) meat, fish or egg — never a
 * fallback for a veg kitchen. Kept so the audit is explicit; anything not in
 * {@link VEG_SAFE_STOCK_PHOTOS} is already rejected.
 */
export const NON_VEG_STOCK_PHOTOS: readonly string[] = [
  "photo-1555939594-58d7cb561ad1", // grilled meat & chicken skewers (old vendor cover default)
  "photo-1490645935967-10de6ba17061", // salad bowl with boiled eggs (old Chaat Station photo)
  "photo-1626074353765-517a681e40be", // tandoori chicken (old Momo Counter photo)
  "photo-1633945274405-b6c8069047b0", // mutton biryani
  "photo-1599487488170-d11ec9c172f0", // meat skewers on a grill
  "photo-1504674900247-0877df9cc836", // sliced meat bowls
  "photo-1467003909585-2f8a72700288", // salmon
  "photo-1600891964599-f61ba0e24092", // spread with chicken wings
  "photo-1546069901-ba9599a7e63c", // salad bowl with egg / chicken
  "photo-1541544741938-0af808871cc0", // burger & fries (old Waffle Bar photo)
  "photo-1565557623262-b51c2513a641", // chicken curry with naan (old Dessert Counter photo)
  "photo-1585937421612-70a008356fbe", // chicken curries
  "photo-1606471191009-63994c53433b", // butter chicken
  "photo-1414235077428-338989a2e8c0", // fine-dining plated meat
  "photo-1565895405227-31cffbe0cf86", // plated meat course
];

/** Local photos under `public/` verified veg (Bhojpatra's own art). */
export const VEG_SAFE_LOCAL_IMAGES: readonly string[] = [
  "/placeholders/no-photo.svg", // Bhojpatra logo placeholder
  "/landing/catering/lc_chaat.jpg", // golgappa
  "/landing/catering/lc_chinese.jpg", // veg noodles
  "/landing/catering/lc_jalebi.jpg",
  "/landing/catering/lc_kulfi.jpg",
  "/landing/catering/lc_mocktails.jpg",
  "/landing/catering/lc_pasta.jpg",
  "/landing/catering/lc_pizza.jpg",
  "/landing/catering/lc_tea.jpg",
  "/landing/catering/lc_waffles.jpg",
  "/landing/catering/menu_thali.jpg",
  "/landing/catering/cu_street.jpg",
  "/landing/catering/cu_rajasthani.jpg",
  "/landing/catering/svc_buffet.jpg",
  "/landing/catering/svc_full.jpg",
  "/landing/catering/svc_live.jpg",
  "/landing/catering/svc_desserts.jpg",
  "/landing/catering/svc_bev.jpg",
];

const VEG_SAFE_IDS = new Set(VEG_SAFE_STOCK_PHOTOS);
const NON_VEG_IDS = new Set(NON_VEG_STOCK_PHOTOS);
const VEG_SAFE_LOCAL = new Set(VEG_SAFE_LOCAL_IMAGES);

/** True when a stock / fallback image is on the veg-safe allow-list. */
export function isVegSafeImage(src: string | undefined | null): boolean {
  if (!src) return false;
  const id = stockPhotoId(src);
  if (id) return VEG_SAFE_IDS.has(id);
  return VEG_SAFE_LOCAL.has(src.split("?")[0]);
}

/** True for a stock photo known to show meat, fish or egg. */
export function isNonVegStockImage(src: string | undefined | null): boolean {
  const id = stockPhotoId(src);
  return id !== null && NON_VEG_IDS.has(id);
}
