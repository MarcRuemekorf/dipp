const whole = new Intl.NumberFormat("en-IE", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});
const cents = new Intl.NumberFormat("en-IE", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
});

/** €329 for whole amounts, €329.95 otherwise. */
export function formatPrice(value: number): string {
  return Number.isInteger(value) ? whole.format(value) : cents.format(value);
}

/** Percentage change from `from` to `to`, rounded to a whole number. */
export function percentChange(from: number, to: number): number {
  if (from === 0) return 0;
  return Math.round(((to - from) / from) * 100);
}

/** "−15%", "+4%", with a real minus sign. */
export function formatPercent(pct: number): string {
  if (pct === 0) return "0%";
  return `${pct < 0 ? "−" : "+"}${Math.abs(pct)}%`;
}

/** Supabase returns numeric columns as numbers or strings depending on size. */
export function toNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}
