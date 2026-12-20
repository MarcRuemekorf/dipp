/** Barcodes (GTIN-8, UPC-A/GTIN-12, EAN-13, GTIN-14) as shops publish them in schema.org. */

/** True when the last digit is the GS1 check digit of the ones before it. */
export function hasValidCheckDigit(digits: string): boolean {
  if (!/^\d{8,14}$/.test(digits)) return false;
  let sum = 0;
  // Weights alternate 3, 1, 3, … starting from the digit next to the check digit.
  for (let i = digits.length - 2, weight = 3; i >= 0; i--, weight = 4 - weight) {
    sum += Number(digits[i]) * weight;
  }
  return (10 - (sum % 10)) % 10 === Number(digits[digits.length - 1]);
}

/**
 * One spelling per barcode, so the same product matches across shops: pad to
 * GTIN-14, then drop the leading zero when there is one (GTIN-13). A UPC-A,
 * its EAN-13 and its GTIN-14 all end up as the same 13 digits.
 * Returns null for anything that isn't a valid GTIN.
 */
export function normalizeGtin(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const digits = String(value).replace(/[\s-]/g, "");
  if (![8, 12, 13, 14].includes(digits.length) || !hasValidCheckDigit(digits)) return null;
  const gtin14 = digits.padStart(14, "0");
  return gtin14.startsWith("0") ? gtin14.slice(1) : gtin14;
}
