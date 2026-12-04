/**
 * Normalise an admin-typed package price ("Starts 799₹", "starts 1299₹",
 * "₹1599+") to one display form: "₹1,299". Text with no number (e.g. "Stall
 * Price") is returned unchanged. Used by /book and /landing/catering so the
 * same CMS value always reads the same way.
 */
export function formatTierPrice(raw: string | undefined | null): string {
  const text = (raw ?? "").trim();
  const digits = text.replace(/,/g, "").match(/\d+/);
  if (!digits) return text;
  return `₹${Number(digits[0]).toLocaleString("en-IN")}`;
}
