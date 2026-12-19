"use client";

import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { updateNotificationSettings } from "@/app/actions";
import { Switch } from "@/components/ui/switch";
import { Panel, SectionTitle } from "./panel";

type Settings = { emailAlerts: boolean; dailyDigest: boolean };

const PREFS: { key: keyof Settings; label: string; description: string }[] = [
  {
    key: "emailAlerts",
    label: "Price alert emails",
    description: "An email when an item reaches its alert. Turning this off pauses emails for every item.",
  },
  { key: "dailyDigest", label: "Daily digest", description: "Every price change in one email at 09:00" },
];

export function NotificationSettings({ initial, email }: { initial: Settings; email: string }) {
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
    <Panel id="notifications" aria-labelledby="notifications-h" className="flex scroll-mt-6 flex-col gap-5">
      <div className="flex flex-col gap-1">
        <SectionTitle id="notifications-h">Email notifications</SectionTitle>
        <span className="text-caption text-muted">Sent to {email}</span>
      </div>
      {PREFS.map((pref) => (
        <div key={pref.key} className="flex min-h-11 items-center justify-between gap-4">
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
        Each item&apos;s own alert (target price or percentage drop) is set on its page.
      </p>
    </Panel>
  );
}
