import { describe, expect, it } from "vitest";
import { formatPercent, formatPrice, percentChange, toNumber } from "./money";

describe("money", () => {
  it("formats whole euros without cents and others with", () => {
    expect(formatPrice(329)).toBe("€329");
    expect(formatPrice(1284)).toBe("€1,284");
    expect(formatPrice(49.9)).toBe("€49.90");
  });

  it("computes and formats percentage changes with a real minus sign", () => {
    expect(percentChange(389, 329)).toBe(-15);
    expect(formatPercent(-15)).toBe("−15%");
    expect(formatPercent(4)).toBe("+4%");
    expect(formatPercent(0)).toBe("0%");
  });

  it("reads Supabase numerics", () => {
    expect(toNumber("329.00")).toBe(329);
    expect(toNumber(null)).toBeNull();
  });
});
