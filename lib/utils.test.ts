import { describe, expect, it } from "vitest";
import { cn } from "./utils";

describe("cn", () => {
  it("keeps a text colour next to a custom font size", () => {
    expect(cn("bg-ink text-surface", "h-11 text-body")).toBe("bg-ink text-surface h-11 text-body");
  });

  it("still lets a later font size or colour win", () => {
    expect(cn("text-body", "text-caption")).toBe("text-caption");
    expect(cn("text-drop", "text-target")).toBe("text-target");
  });
});
