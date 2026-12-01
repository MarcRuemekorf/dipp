import { percentChange } from "@/lib/money";

export type AlertRule = {
  type: "target" | "percent";
  /** target: price in EUR. percent: drop in % (15 = 15%). */
  threshold: number;
  /** Price when the alert was saved; the reference for percent alerts. */
  basePrice: number;
  enabled: boolean;
  /** Price at which this alert last fired; null while armed. */
  lastTriggeredPrice: number | null;
};

export type AlertEvaluation = {
  fire: boolean;
  kind: "target" | "drop";
  /** Change vs. the item's added price, e.g. -15. */
  pct: number;
  /** Value to store back into alerts.last_triggered_price. */
  lastTriggeredPrice: number | null;
};

/** The price at or below which the alert's condition holds. */
export function alertTriggerPrice(rule: Pick<AlertRule, "type" | "threshold" | "basePrice">): number {
  return rule.type === "target" ? rule.threshold : Math.round(rule.basePrice * (1 - rule.threshold / 100) * 100) / 100;
}

/**
 * Decide whether a new price should notify the user.
 *
 * Fires the first time the condition holds, then again only if the price
 * drops further, so a price sitting under the target doesn't email every
 * check. Once the price rises back above the trigger price, the alert re-arms.
 */
export function evaluateAlert(rule: AlertRule, price: number, addedPrice: number): AlertEvaluation {
  const kind = rule.type === "target" ? "target" : "drop";
  const pct = percentChange(addedPrice, price);
  const conditionHolds = price <= alertTriggerPrice(rule);

  if (!rule.enabled || !conditionHolds) {
    return { fire: false, kind, pct, lastTriggeredPrice: conditionHolds ? rule.lastTriggeredPrice : null };
  }

  const fire = rule.lastTriggeredPrice === null || price < rule.lastTriggeredPrice;
  return { fire, kind, pct, lastTriggeredPrice: fire ? price : rule.lastTriggeredPrice };
}
