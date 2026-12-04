/**
 * Bhojpatra Special — the curated-catering request form's fixed choices.
 *
 * Shared by the form (CuratedEnquiry) and the API (/api/leads/enquiry-doc) so
 * the values the browser offers are exactly the ones the server accepts. Each
 * option carries its English and Hindi label; the stored value is the id.
 *
 * Launch posture: everything the team needs to call back with a realistic
 * quote is required (occasion, date or "not fixed", city, guests, meal, food
 * preference, per-plate budget, name, mobile). Service style, venue, email,
 * call time, notes and the custom menu PDF are optional extras.
 */

export interface SpecialChoice {
  id: string;
  en: string;
  hi: string;
}

export const MEAL_TIMES: SpecialChoice[] = [
  { id: "breakfast", en: "Breakfast", hi: "नाश्ता" },
  { id: "lunch", en: "Lunch", hi: "दोपहर का भोजन" },
  { id: "hi-tea", en: "Hi-tea", hi: "हाई-टी" },
  { id: "dinner", en: "Dinner", hi: "रात का भोजन" },
];

export const FOOD_PREFS: SpecialChoice[] = [
  { id: "veg", en: "Pure veg", hi: "शुद्ध शाकाहारी" },
  { id: "jain", en: "Jain", hi: "जैन" },
  { id: "veg-nonveg", en: "Veg + Non-veg", hi: "शाकाहारी + मांसाहारी" },
];

/** Per-plate bands (₹) — quotes lead with per-plate, never the total. */
export const BUDGET_BANDS: SpecialChoice[] = [
  { id: "under-500", en: "Under ₹500", hi: "₹500 से कम" },
  { id: "500-800", en: "₹500 – 800", hi: "₹500 – 800" },
  { id: "800-1200", en: "₹800 – 1,200", hi: "₹800 – 1,200" },
  { id: "1200-2000", en: "₹1,200 – 2,000", hi: "₹1,200 – 2,000" },
  { id: "2000-plus", en: "₹2,000+", hi: "₹2,000+" },
  { id: "unsure", en: "Need guidance", hi: "सलाह चाहिए" },
];

export const SERVICE_STYLES: SpecialChoice[] = [
  { id: "buffet", en: "Buffet", hi: "बुफ़े" },
  { id: "live-counters", en: "Live counters", hi: "लाइव काउंटर" },
  { id: "served", en: "Sit-down / served", hi: "बैठकर परोसा" },
  { id: "packed", en: "Packed meals", hi: "पैक्ड मील" },
];

export const CALL_TIMES: SpecialChoice[] = [
  { id: "anytime", en: "Anytime", hi: "कभी भी" },
  { id: "morning", en: "Morning (9–12)", hi: "सुबह (9–12)" },
  { id: "afternoon", en: "Afternoon (12–4)", hi: "दोपहर (12–4)" },
  { id: "evening", en: "Evening (4–8)", hi: "शाम (4–8)" },
];

/** Guest count the form accepts — curated catering starts at a small party
 *  and anything over the cap is a call, not a form. */
export const SPECIAL_MIN_GUESTS = 10;
export const SPECIAL_MAX_GUESTS = 10000;

/** English label for a stored id (admin table, alert email, WhatsApp text). */
export function choiceLabel(list: SpecialChoice[], id: string | undefined): string {
  if (!id) return "";
  return list.find((c) => c.id === id)?.en ?? id;
}

export function isChoice(list: SpecialChoice[], id: unknown): id is string {
  return typeof id === "string" && list.some((c) => c.id === id);
}
