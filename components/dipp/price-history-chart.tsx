"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { tokens } from "@/lib/design-tokens";
import { formatPrice } from "@/lib/money";

type Point = { date: string; price: number };

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const dayTime = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});
const axisTick = { fill: tokens.muted, fontSize: 13 };
const PILL_W = 160;
const PILL_H = 24;
const pill = "inline-flex rounded-control px-2 py-0.5 text-caption font-semibold whitespace-nowrap tabular-nums";

/** First day of each month strictly inside the range, as axis ticks between "Added" and "Today". */
function monthTicks(from: number, to: number) {
  const ticks: number[] = [];
  const d = new Date(from);
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  for (d.setMonth(d.getMonth() + 1); d.getTime() < to; d.setMonth(d.getMonth() + 1)) ticks.push(d.getTime());
  // Keep clear of the two labelled ends.
  const gap = (to - from) * 0.12;
  return ticks.filter((t) => t - from > gap && to - t > gap);
}

/**
 * Price since the item was added, ending today. The added price and today's
 * price are marked; the alert's trigger price is a dashed line with its own pill.
 */
export function PriceHistoryChart({
  history,
  targetPrice,
  acrossShops = false,
}: {
  history: Point[];
  targetPrice: number | null;
  /** The line is the lowest price across the item's shops. */
  acrossShops?: boolean;
}) {
  const data = history.map((p) => ({ t: Date.parse(p.date), price: p.price }));
  const prices = data.map((d) => d.price).concat(targetPrice ?? []);
  const pad = Math.max(5, (Math.max(...prices) - Math.min(...prices)) * 0.15);
  const domain = [
    Math.max(0, Math.floor((Math.min(...prices) - pad) / 10) * 10),
    Math.ceil((Math.max(...prices) + pad) / 10) * 10,
  ];
  const first = data[0];
  const last = data.at(-1)!;
  const ticks = [first.t, ...monthTicks(first.t, last.t), last.t];

  const summary =
    `${acrossShops ? "Lowest price across your shops" : "Price"} since you added it on ${day.format(first.t)}: ` +
    `from ${formatPrice(first.price)} ` +
    `to ${formatPrice(last.price)} today, lowest ${formatPrice(Math.min(...data.map((d) => d.price)))}` +
    (targetPrice !== null ? `. Target ${formatPrice(targetPrice)}.` : ".");

  return (
    <figure className="m-0">
      <figcaption className="sr-only">{summary}</figcaption>
      <div aria-hidden className="h-[220px] w-full">
        <ResponsiveContainer>
          <AreaChart data={data} margin={{ top: 32, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={tokens.hairline} />
            <XAxis
              dataKey="t"
              type="number"
              scale="time"
              domain={["dataMin", "dataMax"]}
              ticks={ticks}
              interval="preserveStartEnd"
              tickFormatter={(t: number) =>
                t === first.t ? `Added ${day.format(t)}` : t === last.t ? "Today" : day.format(t)
              }
              tick={axisTick}
              tickLine={false}
              axisLine={false}
              minTickGap={24}
              padding={{ left: 36, right: 24 }}
            />
            <YAxis
              domain={domain}
              tickFormatter={(v: number) => formatPrice(v)}
              tick={axisTick}
              tickLine={false}
              axisLine={false}
              width={56}
              tickCount={4}
            />
            <Tooltip
              cursor={{ stroke: tokens.muted, strokeWidth: 1 }}
              content={({ active, payload }) => {
                const point = payload?.[0]?.payload as { t: number; price: number } | undefined;
                if (!active || !point) return null;
                return (
                  <div className="rounded-inner bg-surface px-3 py-2 text-caption shadow-[0_2px_8px_rgb(15_17_21/0.12)]">
                    <div className="text-muted">{dayTime.format(point.t)}</div>
                    <div className="text-body font-semibold tabular-nums">{formatPrice(point.price)}</div>
                  </div>
                );
              }}
            />
            <Area
              type="linear"
              dataKey="price"
              stroke={tokens.ink}
              strokeWidth={2.5}
              strokeLinejoin="round"
              fill={tokens.chartFill}
              fillOpacity={1}
              activeDot={{ r: 5, fill: tokens.ink, stroke: tokens.surface, strokeWidth: 2 }}
              isAnimationActive={false}
            />
            {targetPrice !== null && (
              <ReferenceLine
                y={targetPrice}
                stroke={tokens.targetLine}
                strokeWidth={1.5}
                strokeDasharray="6 5"
                // A pill at the line's right end, just above it.
                label={({ viewBox }) => {
                  const box = viewBox as { x: number; y: number; width: number };
                  return (
                    <foreignObject x={box.x + box.width - PILL_W} y={box.y - PILL_H - 4} width={PILL_W} height={PILL_H}>
                      <div className="flex justify-end">
                        <span className={`${pill} bg-target-soft text-target`}>Target {formatPrice(targetPrice)}</span>
                      </div>
                    </foreignObject>
                  );
                }}
              />
            )}
            <ReferenceDot
              x={first.t}
              y={first.price}
              r={5}
              fill={tokens.surface}
              stroke={tokens.ink}
              strokeWidth={2}
              // Left-aligned above the dot, so it never collides with the y-axis ticks.
              label={({ viewBox }) => {
                const box = viewBox as { x: number; y: number };
                return (
                  <foreignObject x={box.x - 8} y={box.y - PILL_H - 10} width={PILL_W} height={PILL_H + 4}>
                    <span className={`${pill} bg-surface text-ink-soft shadow-[0_1px_2px_rgb(15_17_21/0.12)]`}>
                      Added at {formatPrice(first.price)}
                    </span>
                  </foreignObject>
                );
              }}
            />
            <ReferenceDot x={last.t} y={last.price} r={5} fill={tokens.ink} stroke={tokens.surface} strokeWidth={3} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
