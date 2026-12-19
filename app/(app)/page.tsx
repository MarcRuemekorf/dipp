import Link from "next/link";
import { Suspense } from "react";
import { AddItemForm } from "@/components/dipp/add-item-form";
import { TagTile } from "@/components/dipp/logo";
import { NewWishlistDialog } from "@/components/dipp/new-wishlist-dialog";
import { PageHeader, SectionTitle, Thumb } from "@/components/dipp/panel";
import { PageSkeleton } from "@/components/dipp/page-skeleton";
import { ChangeTag, PriceTag } from "@/components/dipp/price-tag";
import { Tag } from "@/components/dipp/tag";
import { getOverview } from "@/lib/data";
import { formatPrice } from "@/lib/money";

export default function OverviewPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  const { lists, newDrops, itemCount } = await getOverview();

  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        title="Your wishlists"
        description={
          <p>
            {lists.length === 0
              ? "Nothing tracked yet"
              : `${itemCount} ${itemCount === 1 ? "item" : "items"} tracked across ${lists.length} ${lists.length === 1 ? "list" : "lists"}`}
          </p>
        }
        actions={<NewWishlistDialog />}
      />

      {lists.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          {newDrops.length > 0 && (
            <section aria-labelledby="drops-h" className="flex flex-col gap-4">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <SectionTitle id="drops-h">New price drops</SectionTitle>
                  <span className="text-caption text-muted">
                    Since your last visit. Percentages compare with the price when you added the item.
                  </span>
                </div>
                <Link href="/alerts" className="text-body font-semibold no-underline">
                  See all alerts
                </Link>
              </div>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-4">
                {newDrops.map((item) => (
                  <Link
                    key={item.id}
                    href={`/items/${item.id}`}
                    className="flex card-lift items-center gap-4 rounded-panel bg-surface p-4 text-ink no-underline"
                  >
                    <Thumb src={item.imageUrl} size="md" />
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="truncate text-body font-semibold">{item.name}</span>
                      <span className="text-caption text-muted">{item.listName}</span>
                      <PriceTag value={item.price} className="mt-1" />
                    </div>
                    <ChangeTag pct={item.pct} size="md" className="self-start" />
                  </Link>
                ))}
              </div>
            </section>
          )}

          <section aria-labelledby="lists-h" className="flex flex-col gap-4">
            <SectionTitle id="lists-h">All lists</SectionTitle>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-4">
              {lists.map((list) => (
                <Link
                  key={list.id}
                  href={`/lists/${list.id}`}
                  className="flex card-lift flex-col gap-4 rounded-panel bg-surface p-4 text-ink no-underline"
                >
                  <div className="grid grid-cols-2 gap-2">
                    {Array.from({ length: 4 }, (_, i) => (
                      <Thumb key={i} src={list.items[i]?.imageUrl} size="fill" />
                    ))}
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-title font-semibold">{list.name}</span>
                    <span className="flex gap-3 text-body text-muted">
                      <span>{list.countLabel}</span>
                      <span className="tabular-nums">{formatPrice(list.total)} total</span>
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {list.drops > 0 && <Tag tone="drop">{list.dropsLabel}</Tag>}
                    <Tag>{list.alertsLabel}</Tag>
                    {list.shared && <Tag>Shared</Tag>}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

/** First visit: one link is enough to start. */
function EmptyState() {
  return (
    <section
      aria-labelledby="empty-h"
      className="flex flex-col items-center gap-4 rounded-panel bg-surface px-8 py-12 text-center"
    >
      <TagTile />
      <h2 id="empty-h" className="text-title font-semibold">
        Start with one product you want
      </h2>
      <p className="max-w-[46ch] text-body leading-normal text-muted">
        Paste a link from any shop. We save it to a new wishlist and check the price every few hours.
      </p>
      <AddItemForm />
    </section>
  );
}
