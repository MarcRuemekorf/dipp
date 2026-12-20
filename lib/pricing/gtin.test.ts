import { describe, expect, it } from "vitest";
import { hasValidCheckDigit, normalizeGtin } from "./gtin";

describe("hasValidCheckDigit", () => {
  it("accepts valid GTIN-8, GTIN-12, GTIN-13 and GTIN-14", () => {
    expect(hasValidCheckDigit("96385074")).toBe(true);
    expect(hasValidCheckDigit("036000291452")).toBe(true);
    expect(hasValidCheckDigit("4006381333931")).toBe(true);
    expect(hasValidCheckDigit("10614141000415")).toBe(true);
  });

  it("rejects a wrong check digit and non-digits", () => {
    expect(hasValidCheckDigit("4006381333932")).toBe(false);
    expect(hasValidCheckDigit("40063813339X1")).toBe(false);
    expect(hasValidCheckDigit("")).toBe(false);
  });
});

describe("normalizeGtin", () => {
  it("keeps an EAN-13 as is", () => {
    expect(normalizeGtin("4006381333931")).toBe("4006381333931");
  });

  it("spells a UPC-A, its EAN-13 and its GTIN-14 the same way", () => {
    expect(normalizeGtin("036000291452")).toBe("0036000291452");
    expect(normalizeGtin("0036000291452")).toBe("0036000291452");
    expect(normalizeGtin("00036000291452")).toBe("0036000291452");
  });

  it("keeps a GTIN-14 with a packaging digit", () => {
    expect(normalizeGtin("10614141000415")).toBe("10614141000415");
  });

  it("pads a GTIN-8", () => {
    expect(normalizeGtin("96385074")).toBe("0000096385074");
  });

  it("accepts numbers and strips spaces and dashes", () => {
    expect(normalizeGtin(4006381333931)).toBe("4006381333931");
    expect(normalizeGtin(" 4 006381-333931 ")).toBe("4006381333931");
  });

  it("returns null for invalid values", () => {
    expect(normalizeGtin("4006381333932")).toBeNull();
    expect(normalizeGtin("12345")).toBeNull();
    expect(normalizeGtin("123456789")).toBeNull();
    expect(normalizeGtin(null)).toBeNull();
    expect(normalizeGtin({ gtin: "4006381333931" })).toBeNull();
  });
});
