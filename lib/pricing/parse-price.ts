/**
 * Parse a price as shops write it: 329, "329.00", "€ 1.299,95", "1,299.95",
 * "329,-". Returns null when there is no usable number.
 */
export function parsePrice(input: unknown): number | null {
  if (typeof input === "number") return Number.isFinite(input) && input >= 0 ? input : null;
  if (typeof input !== "string") return null;

  const cleaned = input.replace(/[^\d.,-]/g, "").replace(/[,.]-$/, "");
  if (!/\d/.test(cleaned)) return null;

  const lastComma = cleaned.lastIndexOf(",");
  const lastDot = cleaned.lastIndexOf(".");
  let normalized: string;

  if (lastComma > -1 && lastDot > -1) {
    // Both present: whichever comes last is the decimal separator.
    normalized = lastComma > lastDot ? cleaned.replace(/\./g, "").replace(",", ".") : cleaned.replace(/,/g, "");
  } else if (lastComma > -1 || lastDot > -1) {
    // One kind of separator: "329,95" / "329.95" are decimals, while
    // "1.299" / "1,299" / "1.299.000" (groups of three) are thousands.
    const parts = cleaned.split(lastComma > -1 ? "," : ".");
    const tail = parts.pop()!;
    normalized = parts.length > 1 || tail.length === 3 ? parts.join("") + tail : `${parts.join("")}.${tail}`;
  } else {
    normalized = cleaned;
  }

  const value = Number.parseFloat(normalized.replace(/-/g, ""));
  return Number.isFinite(value) && value >= 0 ? Math.round(value * 100) / 100 : null;
}
