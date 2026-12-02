import { describe, expect, it } from "vitest";
import { initials } from "./initials";

describe("initials", () => {
  it("uses the first and last word of the name", () => {
    expect(initials("Marc Ruemekorf", "x@example.com")).toBe("MR");
    expect(initials("  anna  van der berg ", "x@example.com")).toBe("AB");
  });

  it("uses one letter for a one-word name", () => {
    expect(initials("Marc", "x@example.com")).toBe("M");
  });

  it("falls back to the email without a name", () => {
    expect(initials(null, "marc.ruemekorf@example.com")).toBe("MR");
    expect(initials("", "marc@example.com")).toBe("MA");
    expect(initials(null, "")).toBe("?");
  });
});
