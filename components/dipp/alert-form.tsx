"use client";

import Link from "next/link";
import { Mail } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { saveAlert, type ActionState } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { formatPrice } from "@/lib/money";
import { PERCENT_PRESETS } from "@/lib/validation";
import { Field, FieldError, FieldHint } from "./field";
import { Panel, SectionTitle } from "./panel";
import { Pill, SegmentedControl } from "./pill";

type AlertValue = { type: "target" | "percent"; threshold: number; enabled: boolean };

export function AlertForm({
  itemId,
  price,
  lowest,
  alert,
  email,
  shop,
  countedCount,
  hasCurrentPrice,
}: {
  itemId: string;
  /** Today's lowest counted price across the item's shops. */
  price: number;
  lowest: number;
  /** The shop with that price, set when the item has 2 or more shops. */
  shop?: string;
  /** How many shops have a current price (multi-shop items only). */
  countedCount: number;
  /** False when no shop is in stock with a recent check: there's no price to compare with. */
  hasCurrentPrice: boolean;
  alert: AlertValue | null;
  /** Where alert emails go; the profile page decides whether they're sent. */
  email: string;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveAlert, null);
  const [type, setType] = useState(alert?.type ?? "target");
  const [enabled, setEnabled] = useState(alert?.enabled ?? true);
  const [target, setTarget] = useState(
    alert?.type === "target" ? String(alert.threshold) : String(Math.floor(price * 0.9)),
  );
  const [pct, setPct] = useState(alert?.type === "percent" ? alert.threshold : 15);

  useEffect(() => {
    if (state?.ok) toast.success(state.message ?? "Saved");
  }, [state]);

  const targetValue = Number(target.replace(",", "."));
  const below = price - targetValue;
  const waiting = "No shop has a current price, so the alert waits until one does.";
  const targetHint = !hasCurrentPrice
    ? waiting
    : Number.isFinite(targetValue) && targetValue > 0
      ? below > 0
        ? shop
          ? `That's ${formatPrice(below)} (${Math.round((below / price) * 100)}%) below today's lowest price: ${formatPrice(price)} at ${shop}.`
          : `That's ${formatPrice(below)} (${Math.round((below / price) * 100)}%) below today's ${formatPrice(price)}. Lowest seen: ${formatPrice(lowest)}.`
        : `That's at or above today's ${formatPrice(price)}, so it would trigger on the next check.`
      : "Enter a price in euros.";
  const pctPrice = Math.round(price * (1 - pct / 100));

  return (
    <Panel id="alert" aria-labelledby="alert-h" className="flex flex-col gap-5">
      <form action={action} className="contents">
        <input type="hidden" name="itemId" value={itemId} />
        <input type="hidden" name="type" value={type} />
        {enabled && <input type="hidden" name="enabled" value="on" />}

        <div className="flex items-center justify-between gap-3">
          <SectionTitle id="alert-h">Price alert</SectionTitle>
          <Switch checked={enabled} onCheckedChange={setEnabled} aria-label="Price alert on" />
        </div>

        <SegmentedControl aria-label="Alert type">
          <Pill variant="segment" aria-pressed={type === "target"} onClick={() => setType("target")}>
            Target price
          </Pill>
          <Pill variant="segment" aria-pressed={type === "percent"} onClick={() => setType("percent")}>
            Percentage drop
          </Pill>
        </SegmentedControl>

        {type === "target" ? (
          <div className="flex flex-col gap-2">
            <label htmlFor="threshold" className="text-body font-semibold">
              Notify me when the price is at or below
            </label>
            <Field size="lg">
              <span aria-hidden className="text-muted">
                €
              </span>
              <input
                id="threshold"
                name="threshold"
                inputMode="decimal"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                aria-describedby="threshold-hint"
                aria-invalid={state?.error ? true : undefined}
              />
            </Field>
            <FieldHint id="threshold-hint">{targetHint}</FieldHint>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            <span id="pct-label" className="text-body font-semibold">
              Notify me when it drops by
            </span>
            {/* An older custom threshold keeps working; no preset shows as picked until one is. */}
            <div role="group" aria-labelledby="pct-label" className="grid grid-cols-4 gap-2">
              {PERCENT_PRESETS.map((p) => (
                <Pill key={p} variant="preset" aria-pressed={pct === p} onClick={() => setPct(p)}>
                  {p}%
                </Pill>
              ))}
            </div>
            <input type="hidden" name="threshold" value={pct} />
            <FieldHint>
              {!hasCurrentPrice
                ? waiting
                : shop
                  ? `You'll hear from us at ${formatPrice(pctPrice)} or less (−${pct}% from today's lowest price, ${formatPrice(price)}).`
                  : `You'll hear from us at ${formatPrice(pctPrice)} or less (−${pct}% from today's ${formatPrice(price)}).`}
            </FieldHint>
          </div>
        )}

        <FieldError>{state?.error}</FieldError>

        {shop && (
          <p className="text-caption leading-[1.45] text-muted">
            Watches the lowest current price across {countedCount} {countedCount === 1 ? "shop" : "shops"} with a
            current price. Out-of-stock shops and shops we couldn&apos;t check don&apos;t count. The alert email says
            which shop it is.
          </p>
        )}

        <p className="flex items-start gap-2 text-body">
          <Mail aria-hidden className="mt-[3px] size-4 flex-none text-muted" />
          <span className="min-w-0 [overflow-wrap:anywhere]">
            Emails go to {email}.{" "}
            <Link href="/profile#notifications" className="font-semibold">
              Change in settings
            </Link>
          </span>
        </p>
        <details className="text-caption text-ink-soft">
          <summary className="flex min-h-8 cursor-pointer items-center font-semibold">When does an alert fire?</summary>
          <p className="mt-1 leading-normal text-muted">
            We check prices every few hours. The alert fires once when the lowest price reaches your target, and again
            only if it drops further. Shops that are out of stock or couldn&apos;t be checked don&apos;t count, so a
            stale price never triggers it.
          </p>
        </details>

        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Saving…" : "Save alert"}
        </Button>
      </form>
    </Panel>
  );
}
