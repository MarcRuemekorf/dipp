import { describe, expect, it } from "vitest";
import { lowestSeries, pointsSinceJoined } from "./history";

const at = (hours: number) => new Date(Date.UTC(2026, 11, 1) + hours * 3_600_000).toISOString();

describe("lowestSeries", () => {
  it("follows a single shop as is", () => {
    const points = [
      { shopId: "a", date: at(0), price: 389 },
      { shopId: "a", date: at(6), price: 349 },
      { shopId: "a", date: at(60), price: 359 },
    ];
    expect(lowestSeries(points).map((p) => p.price)).toEqual([389, 349, 359]);
  });

  it("takes the lowest current price across shops", () => {
    const points = [
      { shopId: "a", date: at(0), price: 150 },
      { shopId: "b", date: at(1), price: 120 },
      { shopId: "a", date: at(6), price: 140 },
      { shopId: "b", date: at(7), price: 130 },
    ];
    expect(lowestSeries(points).map((p) => p.price)).toEqual([150, 120, 120, 130]);
  });

  it("drops a shop whose last price is over a day old", () => {
    const points = [
      { shopId: "b", date: at(0), price: 100 },
      { shopId: "a", date: at(1), price: 150 },
      { shopId: "a", date: at(30), price: 150 },
    ];
    expect(lowestSeries(points).map((p) => p.price)).toEqual([100, 100, 150]);
  });

  it("sorts points by date", () => {
    const points = [
      { shopId: "a", date: at(6), price: 140 },
      { shopId: "a", date: at(0), price: 150 },
    ];
    expect(lowestSeries(points)).toEqual([
      { date: at(0), price: 150 },
      { date: at(6), price: 140 },
    ]);
  });
});

describe("pointsSinceJoined", () => {
  it("drops points from before a shop joined", () => {
    const points = [
      { shopId: "b", date: at(-48), price: 300 },
      { shopId: "b", date: at(6), price: 320 },
    ];
    expect(pointsSinceJoined(points, new Map([["b", at(0)]]))).toEqual([{ shopId: "b", date: at(6), price: 320 }]);
  });

  it("starts a shop at the price it had when it joined", () => {
    const points = [
      { shopId: "b", date: at(-0.001), price: 349 },
      { shopId: "b", date: at(6), price: 339 },
    ];
    expect(pointsSinceJoined(points, new Map([["b", at(0)]]))).toEqual([
      { shopId: "b", date: at(0), price: 349 },
      { shopId: "b", date: at(6), price: 339 },
    ]);
  });
});
