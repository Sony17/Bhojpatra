/**
 * The unit an order is priced in. Feasts bill per plate (headcount = guests);
 * a Baina (sweet box) order is placed with occasion "Baina Box" and stores its
 * box count in `guests` (see BainaBoxOrderPanel), so it bills per box.
 */
export interface OrderUnit {
  /** Singular unit — "plate" / "box". */
  unit: { en: string; hi: string };
  /** "Per plate" / "Per box". */
  per: { en: string; hi: string };
  /** What the `guests` count means — "Guests" / "Boxes". */
  count: { en: string; hi: string };
}

export function isBainaOrder(occasion?: string | null): boolean {
  return /\bbaina\b/i.test(occasion ?? "");
}

const PLATE: OrderUnit = {
  unit: { en: "plate", hi: "प्लेट" },
  per: { en: "Per plate", hi: "प्रति प्लेट" },
  count: { en: "Guests", hi: "मेहमान" },
};

const BOX: OrderUnit = {
  unit: { en: "box", hi: "बॉक्स" },
  per: { en: "Per box", hi: "प्रति बॉक्स" },
  count: { en: "Boxes", hi: "बॉक्स" },
};

export function orderUnit(occasion?: string | null): OrderUnit {
  return isBainaOrder(occasion) ? BOX : PLATE;
}
