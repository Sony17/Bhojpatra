/**
 * The public trust figures, in one place. Every page that quotes a size or
 * reach number (About, Partner, ad pages, the search assistant) reads it from
 * here so the site never contradicts itself.
 *
 * Keep these conservative and true. Do not add a figure here unless the
 * business can back it up.
 */
export const siteStats = {
  /** Caterers & food-stall brands listed on the platform. */
  caterers: { value: "500+", label: "Caterers & stalls", labelHi: "कैटरर और स्टॉल" },
  /** Cities served. */
  cities: { value: "20+", label: "Cities served", labelHi: "सेवित शहर" },
  /** What a vendor pays to join the marketplace. */
  joiningFee: { value: "Zero", valueHi: "शून्य", label: "Joining fee", labelHi: "जॉइनिंग फीस" },
} as const;

export type SiteStat = { value: string; valueHi?: string; label: string; labelHi: string };
