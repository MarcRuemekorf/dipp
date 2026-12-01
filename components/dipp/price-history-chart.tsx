"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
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

/** Price since the item was added (one series), with the alert's trigger price as a dashed line. */
export function PriceHistoryChart({ history, targetPrice }: { history: Point[]; targetPrice: number | null }) {
  const data = history.map((p) => ({ t: Date.parse(p.date), price: p.price }));
  const prices = data.map((d) => d.price).concat(targetPrice ?? []);
  const pad = Math.max(5, (Math.max(...prices) - Math.min(...prices)) * 0.15);
  const domain = [
    Math.max(0, Math.floor((Math.min(...prices) - pad) / 10) * 10),
    Math.ceil((Math.max(...prices) + pad) / 10) * 10,
  ];
  const first = data[0];
  const last = data.at(-1)!;

  const summary =
    `Price since you added it on ${day.format(first.t)}: from ${formatPrice(first.price)} ` +
    `to ${formatPrice(last.price)} now, lowest ${formatPrice(Math.min(...data.map((d) => d.price)))}` +
    (targetPrice !== null ? `. Alert at ${formatPrice(targetPrice)}.` : ".");

  return (
    <figure className="m-0">
      <figcaption className="sr-only">{summary}</figcaption>
      <div aria-hidden className="h-[240px] w-full">
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 28, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={tokens.hairline} />
            <XAxis
              dataKey="t"
              type="number"
              scale="time"
              domain={["dataMin", "dataMax"]}
              tickFormatter={(t: number) => day.format(t)}
              tick={axisTick}
              tickLine={false}
              axisLine={false}
              minTickGap={48}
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
            {targetPrice !== null && (
              <ReferenceLine
                y={targetPrice}
                stroke={tokens.targetLine}
                strokeWidth={1.5}
                strokeDasharray="6 5"
                label={{
                  value: `Target ${formatPrice(targetPrice)}`,
                  position: "insideBottomLeft",
                  fill: tokens.target,
                  fontSize: 13,
                  fontWeight: 600,
                }}
              />
            )}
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
            <Line
              type="linear"
              dataKey="price"
              stroke={tokens.ink}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 5, fill: tokens.ink, stroke: tokens.surface, strokeWidth: 2 }}
              isAnimationActive={false}
            />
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
                  <text x={box.x} y={box.y - 8} textAnchor="start" fill={tokens.ink} fontSize={13} fontWeight={600}>
                    Added at {formatPrice(first.price)}
                  </text>
                );
              }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
