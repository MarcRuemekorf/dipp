"use client";

import { useEffect, useState } from "react";

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

function relative(date: string) {
  const minutes = Math.round((Date.now() - Date.parse(date)) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return rtf.format(-minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (hours < 24) return rtf.format(-hours, "hour");
  return rtf.format(-Math.round(hours / 24), "day");
}

/** "12 min ago". Rendered on the client so the server output stays cacheable. */
export function RelativeTime({ date }: { date: string }) {
  const [label, setLabel] = useState<string | null>(null);
  useEffect(() => {
    const update = () => setLabel(relative(date));
    update();
    const timer = setInterval(update, 60_000);
    return () => clearInterval(timer);
  }, [date]);
  return <time dateTime={date}>{label ?? new Date(date).toLocaleDateString("en-GB")}</time>;
}
