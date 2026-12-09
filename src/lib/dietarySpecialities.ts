/**
 * Special diets a kitchen can cook, beyond its veg / non-veg classification —
 * exactly the ones the homepage's "Catering for Every Preference" section
 * advertises (components/sections/DietaryTypes.tsx). A vendor ticks them in
 * onboarding (About you); they're saved on the listing as
 * `dietarySpecialities` and make the homepage tiles' `/vendors?q=…` searches
 * find that vendor.
 */
export interface DietarySpeciality {
  id: string;
  en: string;
  hi: string;
  /** Extra words the homepage / customers search with (lower-case). */
  searchAs: string[];
  /** Meat-free by definition — not offered to a non-veg-only kitchen. */
  vegOnly: boolean;
}

export const DIETARY_SPECIALITIES: DietarySpeciality[] = [
  { id: "jain", en: "Jain Food", hi: "जैन भोजन", searchAs: ["jain", "no onion", "no garlic"], vegOnly: true },
  { id: "vegan", en: "Vegan", hi: "वीगन", searchAs: ["vegan", "plant-based", "plant based"], vegOnly: true },
  { id: "satvik", en: "Satvik Food", hi: "सात्विक भोजन", searchAs: ["satvik", "sattvic", "satvic"], vegOnly: true },
  { id: "gluten-free", en: "Gluten-Free", hi: "ग्लूटेन-फ़्री", searchAs: ["gluten-free", "gluten free"], vegOnly: false },
  { id: "healthy", en: "Health & Low-Oil", hi: "हेल्दी और कम तेल", searchAs: ["healthy", "health", "low-oil", "low oil"], vegOnly: false },
  { id: "diabetic", en: "Diabetic-Friendly", hi: "डायबिटिक-फ़्रेंडली", searchAs: ["diabetic", "sugar-free", "sugar free", "low sugar"], vegOnly: false },
];

const BY_ID = new Map(DIETARY_SPECIALITIES.map((d) => [d.id, d]));

/** Keep known ids only, once each, in catalogue order. A non-veg-only kitchen
 *  can't claim a meat-free diet. */
export function cleanDietarySpecialities(v: unknown, offering?: string): string[] {
  if (!Array.isArray(v)) return [];
  const picked = new Set(v.filter((x): x is string => typeof x === "string").map((x) => x.trim().toLowerCase()));
  return DIETARY_SPECIALITIES.filter(
    (d) => picked.has(d.id) && !(d.vegOnly && offering === "non-veg"),
  ).map((d) => d.id);
}

/** Customer-facing names of the picked diets. */
export function dietarySpecialityNames(ids: readonly string[] | undefined): string[] {
  return (ids ?? []).map((id) => BY_ID.get(id)?.en).filter((n): n is string => Boolean(n));
}

/** Does a catalogue search (lower-cased) match one of these diets? */
export function matchesDietarySearch(ids: readonly string[] | undefined, q: string): boolean {
  if (!q || !ids?.length) return false;
  return ids.some((id) => {
    const d = BY_ID.get(id);
    return Boolean(d && (d.en.toLowerCase().includes(q) || d.searchAs.some((w) => w.includes(q) || q.includes(w))));
  });
}
