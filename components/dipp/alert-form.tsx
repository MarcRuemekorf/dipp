"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { saveAlert, type ActionState } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { formatPrice } from "@/lib/money";
import { PERCENT_PRESETS } from "@/lib/validation";
import { Field, FieldError, FieldHint } from "./field";
import { Panel, SectionTitle } from "./panel";
import { Pill, SegmentedControl } from "./pill";

type AlertValue = { type: "target" | "percent"; threshold: number; enabled: boolean; email: boolean };

export function AlertForm({
  itemId,
  price,
  lowest,
  alert,
}: {
  itemId: string;
  price: number;
  lowest: number;
  alert: AlertValue | null;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveAlert, null);
  const [type, setType] = useState(alert?.type ?? "target");
  const [enabled, setEnabled] = useState(alert?.enabled ?? true);
  const [email, setEmail] = useState(alert?.email ?? true);
  const [target, setTarget] = useState(
    alert?.type === "target" ? String(alert.threshold) : String(Math.floor(price * 0.9)),
  );
  const [pct, setPct] = useState(alert?.type === "percent" ? alert.threshold : 15);
  const isPreset = (PERCENT_PRESETS as readonly number[]).includes(pct);
  const [customPct, setCustomPct] = useState(!isPreset);

  useEffect(() => {
    if (state?.ok) toast.success(state.message ?? "Saved");
  }, [state]);

  const targetValue = Number(target.replace(",", "."));
  const below = price - targetValue;
  const targetHint =
    Number.isFinite(targetValue) && targetValue > 0
      ? below > 0
        ? `That's ${formatPrice(below)} (${Math.round((below / price) * 100)}%) below today's ${formatPrice(price)}. Lowest seen: ${formatPrice(lowest)}.`
        : `That's at or above today's ${formatPrice(price)}, so it would trigger on the next check.`
      : "Enter a price in euros.";
  const pctPrice = Math.round(price * (1 - pct / 100));

  return (
    <Panel id="alert" aria-labelledby="alert-h" className="flex flex-[1_1_340px] flex-col gap-5">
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
            <div role="group" aria-labelledby="pct-label" className="grid grid-cols-4 gap-2">
              {PERCENT_PRESETS.map((p) => (
                <Pill
                  key={p}
                  variant="preset"
                  aria-pressed={!customPct && pct === p}
                  onClick={() => {
                    setCustomPct(false);
                    setPct(p);
                  }}
                >
                  {p}%
                </Pill>
              ))}
              <Pill variant="preset" aria-pressed={customPct} onClick={() => setCustomPct(true)} className="col-span-4">
                Custom
              </Pill>
            </div>
            {customPct ? (
              <div className="flex flex-col gap-2">
                <label htmlFor="threshold" className="sr-only">
                  Custom percentage
                </label>
                <Field size="sm" className="max-w-40">
                  <input
                    id="threshold"
                    name="threshold"
                    type="number"
                    min={1}
                    max={99}
                    value={pct}
                    onChange={(e) => setPct(Number(e.target.value))}
                  />
                  <span aria-hidden className="text-muted">
                    %
                  </span>
                </Field>
              </div>
            ) : (
              <input type="hidden" name="threshold" value={pct} />
            )}
            <FieldHint>
              You&apos;ll hear from us at {formatPrice(pctPrice)} or less (−{pct}% from today&apos;s{" "}
              {formatPrice(price)}).
            </FieldHint>
          </div>
        )}

        <FieldError>{state?.error}</FieldError>

        <label className="flex min-h-11 items-center gap-2.5 text-body">
          <Checkbox name="email" checked={email} onCheckedChange={(v) => setEmail(v === true)} className="size-5" />
          Email me when this alert triggers
        </label>

        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Saving…" : "Save alert"}
        </Button>
      </form>
    </Panel>
  );
}
