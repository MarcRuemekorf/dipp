import { describe, expect, it } from "vitest";
import { alertTriggerPrice, evaluateAlert, type AlertRule } from "./evaluate";

const target: AlertRule = { type: "target", threshold: 299, basePrice: 329, enabled: true, lastTriggeredPrice: null };
const percent: AlertRule = { type: "percent", threshold: 15, basePrice: 329, enabled: true, lastTriggeredPrice: null };

describe("alertTriggerPrice", () => {
  it("is the threshold for target alerts", () => {
    expect(alertTriggerPrice(target)).toBe(299);
  });

  it("is base price minus the percentage for percent alerts", () => {
    // The design's example: 15% off €329 → €279.65
    expect(alertTriggerPrice(percent)).toBe(279.65);
  });
});

describe("evaluateAlert", () => {
  it("does not fire above the target", () => {
    expect(evaluateAlert(target, 329, 389)).toMatchObject({ fire: false, lastTriggeredPrice: null });
  });

  it("fires at exactly the target, as a target notification", () => {
    expect(evaluateAlert(target, 299, 389)).toEqual({ fire: true, kind: "target", pct: -23, lastTriggeredPrice: 299 });
  });

  it("fires percent alerts as drop notifications", () => {
    expect(evaluateAlert(percent, 279, 329)).toMatchObject({ fire: true, kind: "drop", pct: -15 });
  });

  it("does not fire again while the price stays put", () => {
    expect(evaluateAlert({ ...target, lastTriggeredPrice: 299 }, 299, 389).fire).toBe(false);
  });

  it("fires again when the price drops further", () => {
    expect(evaluateAlert({ ...target, lastTriggeredPrice: 299 }, 289, 389)).toMatchObject({
      fire: true,
      lastTriggeredPrice: 289,
    });
  });

  it("re-arms once the price climbs back above the trigger price", () => {
    const rearmed = evaluateAlert({ ...target, lastTriggeredPrice: 289 }, 319, 389);
    expect(rearmed).toMatchObject({ fire: false, lastTriggeredPrice: null });
    expect(evaluateAlert({ ...target, lastTriggeredPrice: rearmed.lastTriggeredPrice }, 295, 389).fire).toBe(true);
  });

  it("never fires when disabled, but keeps its memory while the condition holds", () => {
    expect(evaluateAlert({ ...target, enabled: false, lastTriggeredPrice: 299 }, 250, 389)).toMatchObject({
      fire: false,
      lastTriggeredPrice: 299,
    });
  });

  it("walks through a realistic series of checks", () => {
    const prices = [389, 349, 299, 299, 289, 329, 295];
    let rule = target;
    const fired: number[] = [];
    for (const price of prices) {
      const result = evaluateAlert(rule, price, 389);
      if (result.fire) fired.push(price);
      rule = { ...rule, lastTriggeredPrice: result.lastTriggeredPrice };
    }
    expect(fired).toEqual([299, 289, 295]);
  });
});
