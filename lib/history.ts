/** A shop stops counting when its last price is older than this (decision 5). */
const STALE_MS = 24 * 60 * 60 * 1000;

export type ShopPoint = { shopId: string; date: string; price: number };
export type HistoryPoint = { date: string; price: number };

/**
 * An item's price history across its shops: at every price point, the lowest
 * of each shop's last price that's under a day old. Points must already start
 * from when each shop joined the item. Out-of-stock checks write no points,
 * so they drop out the same way a stale shop does.
 */
export function lowestSeries(points: ShopPoint[]): HistoryPoint[] {
  const latest = new Map<string, { price: number; at: number }>();
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map((point) => {
    const at = Date.parse(point.date);
    latest.set(point.shopId, { price: point.price, at });
    let lowest = point.price;
    for (const last of latest.values()) {
      if (at - last.at < STALE_MS) lowest = Math.min(lowest, last.price);
    }
    return { date: point.date, price: lowest };
  });
}
