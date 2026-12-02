import { describe, expect, it } from "vitest";
import { sharePath, tokenFromSlug } from "./share";

const token = "7f3a9c01b2d4e5f60718";

describe("share links", () => {
  it("puts a readable slug before the token", () => {
    expect(sharePath("Home office", token)).toBe(`/l/home-office-${token}`);
    expect(sharePath("Café & Küche!", token)).toBe(`/l/cafe-kuche-${token}`);
    expect(sharePath("🎁", token)).toBe(`/l/${token}`);
  });

  it("reads the token back, whatever the slug says", () => {
    expect(tokenFromSlug(`home-office-${token}`)).toBe(token);
    expect(tokenFromSlug(`renamed-since-${token}`)).toBe(token);
    expect(tokenFromSlug(token)).toBe(token);
  });

  it("rejects segments without a valid token", () => {
    expect(tokenFromSlug("home-office")).toBeNull();
    expect(tokenFromSlug(`home-office${token}`)).toBeNull();
    expect(tokenFromSlug(`home-office-${token.toUpperCase()}`)).toBeNull();
  });
});
