"use client";

import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { updateNotificationSettings } from "@/app/actions";
import { Switch } from "@/components/ui/switch";
import { Panel, SectionTitle } from "./panel";

type Settings = { emailAlerts: boolean; dailyDigest: boolean };

const PREFS: { key: keyof Settings; label: string; description: string }[] = [
  { key: "emailAlerts", label: "Email", description: "One email per alert" },
  { key: "dailyDigest", label: "Daily digest", description: "All changes at 09:00" },
];

export function NotificationSettings({ initial }: { initial: Settings }) {
  const [settings, setOptimistic] = useOptimistic(initial);
  const [, startTransition] = useTransition();

  function toggle(key: keyof Settings, value: boolean) {
    const next = { ...settings, [key]: value };
    startTransition(async () => {
      setOptimistic(next);
      try {
        await updateNotificationSettings(next);
      } catch {
        toast.error("Couldn't save that setting.");
      }
    });
  }

  return (
    <Panel aria-labelledby="delivery-h" className="flex flex-[1_1_300px] flex-col gap-4">
      <SectionTitle id="delivery-h">How we notify you</SectionTitle>
      {PREFS.map((pref) => (
        <div key={pref.key} className="flex min-h-11 items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <span id={`${pref.key}-label`} className="text-body font-semibold">
              {pref.label}
            </span>
            <span className="text-caption text-muted">{pref.description}</span>
          </div>
          <Switch
            checked={settings[pref.key]}
            onCheckedChange={(v) => toggle(pref.key, v)}
            aria-labelledby={`${pref.key}-label`}
          />
        </div>
      ))}
      <p className="border-t border-hairline pt-4 text-caption text-muted">
        Each item&apos;s own alert (target price or % drop) is set on its page.
      </p>
    </Panel>
  );
}
