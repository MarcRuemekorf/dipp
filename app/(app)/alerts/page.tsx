import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, Target } from "lucide-react";
import { Suspense } from "react";
import { markAllRead } from "@/app/actions";
import { PageHeader } from "@/components/dipp/panel";
import { PageSkeleton } from "@/components/dipp/page-skeleton";
import { Pill, PillCount } from "@/components/dipp/pill";
import { Tag } from "@/components/dipp/tag";
import { Button } from "@/components/ui/button";
import { getNotifications, getUnreadCount, type NotificationFilter } from "@/lib/data";
import { formatPercent, formatPrice } from "@/lib/money";

export const metadata: Metadata = { title: "Alerts" };

const FILTERS: { id: NotificationFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "target", label: "Target reached" },
];

export default function AlertsPage(props: PageProps<"/alerts">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Alerts {...props} />
    </Suspense>
  );
}

const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "long" });
const short = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

function groupLabel(date: Date, now: Date) {
  const days = Math.floor((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return "Earlier this week";
  return "Older";
}
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

function timeLabel(date: Date, now: Date) {
  const hours = Math.floor((now.getTime() - date.getTime()) / 3_600_000);
  const group = groupLabel(date, now);
  if (group === "Today") return hours < 1 ? "Just now" : `${hours}h ago`;
  if (group === "Yesterday") return "Yesterday";
  return group === "Earlier this week" ? weekday.format(date) : short.format(date);
}

async function Alerts({ searchParams }: PageProps<"/alerts">) {
  const { filter: raw } = await searchParams;
  const filter = FILTERS.find((f) => f.id === raw)?.id ?? "all";
  const [notifications, unread] = await Promise.all([getNotifications(filter), getUnreadCount()]);

  const now = new Date();
  const groups = new Map<string, typeof notifications>();
  for (const n of notifications) {
    const label = groupLabel(new Date(n.createdAt), now);
    groups.set(label, [...(groups.get(label) ?? []), n]);
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Alerts"
        description={<p>{unread === 0 ? "Nothing yet" : `${unread} new since your last visit`}</p>}
        actions={
          <>
            <Button asChild variant="secondary">
              <Link href="/profile#notifications" className="no-underline">
                Email settings
              </Link>
            </Button>
            {unread > 0 && (
              <form action={markAllRead}>
                <Button type="submit" variant="secondary">
                  Mark all as read
                </Button>
              </form>
            )}
          </>
        }
      />

      <nav aria-label="Filter alerts" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Pill key={f.id} asChild>
            <Link
              href={f.id === "all" ? "/alerts" : `/alerts?filter=${f.id}`}
              aria-current={f.id === filter ? "page" : undefined}
              className="no-underline"
            >
              {f.label} {f.id === "unread" && unread > 0 && <PillCount>{unread}</PillCount>}
            </Link>
          </Pill>
        ))}
      </nav>

      {notifications.length === 0 &&
        (filter === "all" ? (
          <div className="flex flex-col items-center gap-2 rounded-panel bg-surface px-6 py-10 text-center">
            <h2 className="text-title font-semibold">No price drops yet</h2>
            <p className="max-w-[46ch] text-body leading-normal text-muted">
              When a price drops or reaches your target, it shows up here and we email you. Set a target on any item to
              get started.
            </p>
            <Button asChild className="mt-2">
              <Link href="/" className="no-underline">
                Go to your items
              </Link>
            </Button>
          </div>
        ) : (
          <p className="rounded-panel bg-surface p-6 text-body text-muted">No alerts match this filter.</p>
        ))}

      {[...groups].map(([label, rows]) => (
        <section key={label} className="flex flex-col gap-2.5">
          <h2 className="text-body font-semibold text-ink-soft">{label}</h2>
          <ul className="overflow-hidden rounded-panel bg-surface">
            {rows.map((n) => {
              const date = new Date(n.createdAt);
              return (
                <li
                  key={n.id}
                  className="flex items-center gap-4 border-b border-hairline bg-surface px-5 py-4 last:border-b-0 data-[kind=target]:bg-linear-to-r data-[kind=target]:from-brand-from/9 data-[kind=target]:to-brand-to/9"
                  data-kind={n.kind}
                >
                  <span
                    className="flex size-11 flex-none items-center justify-center rounded-control data-[kind=drop]:bg-drop-soft data-[kind=drop]:text-drop data-[kind=target]:bg-target-soft data-[kind=target]:text-target"
                    data-kind={n.kind}
                  >
                    {n.kind === "target" ? (
                      <Target aria-hidden className="size-5" />
                    ) : (
                      <ArrowDown aria-hidden className="size-5" />
                    )}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-body leading-[1.4]">
                      <strong className="font-semibold">{n.name}</strong>{" "}
                      {n.kind === "target"
                        ? `hit your target and is now ${formatPrice(n.price)}`
                        : `dropped to ${formatPrice(n.price)}`}
                    </span>
                    <span className="flex flex-wrap items-center gap-3 text-caption text-muted">
                      <Tag tone="drop" size="sm">
                        {formatPercent(n.pct)}
                      </Tag>
                      <span>{n.listName}</span>
                      <time dateTime={n.createdAt}>{timeLabel(date, now)}</time>
                    </span>
                  </div>
                  {n.unread && (
                    <Tag size="sm" className="flex-none bg-unread-soft text-unread">
                      Unread
                    </Tag>
                  )}
                  <Link
                    href={`/items/${n.itemId}`}
                    className="flex h-11 flex-none items-center rounded-control px-3.5 text-body font-semibold no-underline"
                  >
                    View
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
