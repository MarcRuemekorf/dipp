import { describe, expect, it } from "vitest";
import { parsePrice } from "./parse-price";

describe("parsePrice", () => {
  it.each([
    [329, 329],
    ["329", 329],
    ["329.00", 329],
    ["329.95", 329.95],
    ["329,95", 329.95],
    ["€ 329,95", 329.95],
    ["€1.299,95", 1299.95],
    ["1,299.95", 1299.95],
    ["1.299", 1299],
    ["1,299", 1299],
    ["1.299.000", 1299000],
    ["329,-", 329],
    ["EUR 49.9", 49.9],
    ["0,99", 0.99],
  ])("parses %j as %d", (input, expected) => {
    expect(parsePrice(input)).toBe(expected);
  });

  it.each([null, undefined, "", "Sold out", Number.NaN, -5, {}])("rejects %j", (input) => {
    expect(parsePrice(input)).toBeNull();
  });
});
