import { describe, expect, it } from "vitest";
import { dropOn, moveBy, moveTo } from "./reorder";

const ids = ["chair", "monitor", "keyboard", "desk"];

describe("reorder", () => {
  it("moves an item to a position, clamped to the list", () => {
    expect(moveTo(ids, "desk", 0)).toEqual(["desk", "chair", "monitor", "keyboard"]);
    expect(moveTo(ids, "chair", 99)).toEqual(["monitor", "keyboard", "desk", "chair"]);
  });

  it("moves one step and stops at the ends", () => {
    expect(moveBy(ids, "keyboard", -1)).toEqual(["chair", "keyboard", "monitor", "desk"]);
    expect(moveBy(ids, "chair", -1)).toBe(ids);
    expect(moveBy(ids, "desk", 1)).toBe(ids);
  });

  it("drops before or after another item", () => {
    expect(dropOn(ids, "desk", "monitor", false)).toEqual(["chair", "desk", "monitor", "keyboard"]);
    expect(dropOn(ids, "chair", "keyboard", true)).toEqual(["monitor", "keyboard", "chair", "desk"]);
  });

  it("returns the same array when a drop changes nothing", () => {
    expect(dropOn(ids, "monitor", "monitor", true)).toBe(ids);
    expect(dropOn(ids, "monitor", "chair", true)).toBe(ids);
    expect(dropOn(ids, "monitor", "gone", true)).toBe(ids);
  });
});
