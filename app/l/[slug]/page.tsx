import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, MessageSquare } from "lucide-react";
import { Suspense } from "react";
import { Thumb } from "@/components/dipp/panel";
import { PageSkeleton } from "@/components/dipp/page-skeleton";
import { PriceTag } from "@/components/dipp/price-tag";
import { RelativeTime } from "@/components/dipp/relative-time";
import { Tag } from "@/components/dipp/tag";
import { Button } from "@/components/ui/button";
import { getSharedList } from "@/lib/data";
import { formatPercent } from "@/lib/money";
import { tokenFromSlug } from "@/lib/share";

const ownerLabel = (ownerName: string | null) => (ownerName ? `${ownerName}'s wishlist` : "Shared wishlist");

// Shared lists are for the people who get the link, not for search engines.
export async function generateMetadata({ params }: PageProps<"/l/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const list = await getSharedList(tokenFromSlug(slug) ?? "");
  return { title: `${ownerLabel(list.ownerName)}: ${list.name}`, robots: { index: false, follow: false } };
}

/** What someone sees when you send them a list's share link. No sign-in needed. */
export default function SharedListPage(props: PageProps<"/l/[slug]">) {
  return (
    <>
      <header className="bg-surface">
        <div className="mx-auto flex max-w-[960px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
          <span className="text-title font-semibold tracking-[-0.02em]">Dipp</span>
          <Button asChild variant="secondary">
            <Link href="/" className="no-underline">
              Make your own wishlist
            </Link>
          </Button>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[960px] flex-col gap-10 px-4 pt-10 pb-18 sm:px-6 sm:pt-12">
        <Suspense fallback={<PageSkeleton />}>
          <SharedList {...props} />
        </Suspense>
      </main>
    </>
  );
}

async function SharedList({ params }: PageProps<"/l/[slug]">) {
  const { slug } = await params;
  const list = await getSharedList(tokenFromSlug(slug) ?? "");
  const count = list.items.length;
  const things = `${count} ${count === 1 ? "thing" : "things"}`;

  return (
    <>
      <div className="flex flex-col gap-2.5">
        <span className="text-body text-muted">{ownerLabel(list.ownerName)}</span>
        <h1 className="text-display font-semibold">{list.name}</h1>
        <p className="max-w-[60ch] text-body leading-normal text-muted">
          {count === 0
            ? "Nothing on this list yet."
            : list.ownerName
              ? `${things} ${list.ownerName} would like, most wanted first.`
              : `${things} on this list, most wanted first.`}{" "}
          Prices are checked every few hours, so a price drop shows up here too.
        </p>
      </div>

      {count > 0 && (
        <ol aria-label="Wishlist items, in order of preference" className="rounded-panel bg-surface">
          {list.items.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center gap-x-5 gap-y-4 border-b border-hairline p-5 last:border-b-0"
            >
              <Thumb src={item.imageUrl} alt="" className="size-22" />
              <div className="flex min-w-0 flex-[1_1_240px] flex-col gap-1">
                <span className="text-title font-semibold tracking-[-0.01em]">{item.name}</span>
                <span className="text-caption text-muted">{item.shop}</span>
                {item.note && (
                  <span className="mt-1 flex items-start gap-1.5 text-body text-ink-soft">
                    <MessageSquare aria-hidden className="mt-0.5 size-4 flex-none text-muted" />
                    <span>
                      <span className="sr-only">{list.ownerName ? `${list.ownerName}'s note: ` : "Note: "}</span>
                      {item.note}
                    </span>
                  </span>
                )}
              </div>
              <div className="flex flex-none items-start gap-2">
                <PriceTag value={item.price} className="leading-none" />
                {item.pct < 0 && <Tag tone="drop">{formatPercent(item.pct)} now</Tag>}
              </div>
              <Button asChild>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  aria-label={`View ${item.name} in the shop`}
                  className="no-underline"
                >
                  View in shop
                  <ArrowUpRight aria-hidden className="size-4" />
                </a>
              </Button>
            </li>
          ))}
        </ol>
      )}

      {list.lastCheckedAt && (
        <p className="text-caption text-muted">
          Prices last checked <RelativeTime date={list.lastCheckedAt} />. The price in the shop may differ.
        </p>
      )}
    </>
  );
}
