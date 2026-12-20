/** A shop stops counting when its last price is older than this (decision 5). */
const STALE_MS = 24 * 60 * 60 * 1000;

export type ShopPoint = { shopId: string; date: string; price: number };
export type HistoryPoint = { date: string; price: number };

/**
 * Each shop's points from when it joined the item. A shop joins with the
 * price it had at that moment, when that price was still current: the check
 * that read a newly linked page lands just before its link.
 */
export function pointsSinceJoined(points: ShopPoint[], joinedAt: Map<string, string>): ShopPoint[] {
  const result: ShopPoint[] = [];
  for (const [shopId, joined] of joinedAt) {
    const own = points.filter((p) => p.shopId === shopId).sort((a, b) => a.date.localeCompare(b.date));
    const before = own.filter((p) => p.date <= joined).at(-1);
    if (before && Date.parse(joined) - Date.parse(before.date) < STALE_MS) {
      result.push({ shopId, date: joined, price: before.price });
    }
    result.push(...own.filter((p) => p.date > joined));
  }
  return result;
}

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
