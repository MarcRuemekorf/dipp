import { ArrowUpRight } from "lucide-react";
import { Suspense } from "react";
import { AlertForm } from "@/components/dipp/alert-form";
import { Breadcrumbs } from "@/components/dipp/breadcrumbs";
import { ItemNoteForm } from "@/components/dipp/item-note-form";
import { Panel, SectionTitle, Thumb } from "@/components/dipp/panel";
import { PageSkeleton } from "@/components/dipp/page-skeleton";
import { PriceHistoryChart } from "@/components/dipp/price-history-chart";
import { PricesOverview } from "@/components/dipp/prices-overview";
import { ChangeTag, PriceTag } from "@/components/dipp/price-tag";
import { Button } from "@/components/ui/button";
import { getItem, getProfile } from "@/lib/data";
import { formatPrice } from "@/lib/money";
import { RelativeTime } from "@/components/dipp/relative-time";
import { RemoveItemButton } from "@/components/dipp/remove-item-button";

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

export default function ItemPage(props: PageProps<"/items/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Item {...props} />
    </Suspense>
  );
}

async function Item({ params }: PageProps<"/items/[id]">) {
  const { id } = await params;
  const [item, profile] = await Promise.all([getItem(id), getProfile()]);
  // history = added, every check since, today: more than two means it has been checked.
  const isLowest = item.hasCurrentPrice && item.price <= item.lowest && item.history.length > 2;
  const since = day.format(Date.parse(item.addedAt));
  // One shop reads as it always has; multi-shop copy starts at two (decision 7).
  const multiShop = item.shopCount > 1;

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumbs
        trail={[
          { href: "/", label: "Wishlists" },
          { href: `/lists/${item.wishlist.id}`, label: item.wishlist.name },
        ]}
        current={item.name}
      />

      {/* Below 900px one column: product, alert, history. Above it the alert sits in a 360px sidebar. */}
      <div className="grid items-start gap-6 min-[900px]:grid-cols-[minmax(0,1fr)_360px] min-[900px]:grid-rows-[auto_1fr]">
        <Panel className="flex min-w-0 flex-wrap items-center gap-6">
          <Thumb src={item.imageUrl} alt={item.name} size="lg" />
          <div className="flex flex-[1_1_260px] flex-col gap-2.5">
            <span className="text-body text-muted">
              {item.countedCount > 1 ? `Lowest of ${item.countedCount} shops: ${item.shop}` : item.shop}
            </span>
            <h1 className="text-heading font-semibold">{item.name}</h1>
            {item.hasCurrentPrice ? (
              <div className="flex flex-wrap items-baseline gap-2.5">
                <PriceTag value={item.price} size="lg" />
                {item.pct !== 0 && <ChangeTag pct={item.pct} suffix=" since added" size="lg" className="self-start" />}
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                <span className="text-heading font-semibold text-muted">No current price</span>
                <span className="text-body text-ink-soft">
                  Last known price: <strong className="font-semibold">{formatPrice(item.price)}</strong> at {item.shop}
                </span>
              </div>
            )}
            {isLowest && (
              <span className="text-body text-ink-soft">
                {multiShop ? "Lowest price across your shops since you added it" : "Lowest price since you added it"}
              </span>
            )}
            {item.lastCheckedAt && (
              <span className="text-caption text-muted">
                Checked <RelativeTime date={item.lastCheckedAt} />
              </span>
            )}
            <div className="mt-1 flex flex-wrap gap-2">
              <Button asChild>
                <a href={item.url} target="_blank" rel="noopener noreferrer nofollow" className="no-underline">
                  Buy at {item.shop}
                  <ArrowUpRight aria-hidden className="size-4" />
                </a>
              </Button>
              <RemoveItemButton itemId={item.id} listName={item.wishlist.name} />
            </div>
          </div>
        </Panel>

        <div className="flex flex-col gap-6 min-[900px]:col-start-2 min-[900px]:row-span-2 min-[900px]:row-start-1">
          <AlertForm
            itemId={item.id}
            price={item.price}
            lowest={item.lowest}
            shop={multiShop ? item.shop : undefined}
            countedCount={item.countedCount}
            hasCurrentPrice={item.hasCurrentPrice}
            email={profile.email}
            alert={
              item.alert
                ? { type: item.alert.type, threshold: item.alert.threshold, enabled: item.alert.enabled }
                : null
            }
          />
          <ItemNoteForm itemId={item.id} note={item.note} />
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <PricesOverview itemId={item.id} shops={item.shops} />

          <Panel aria-labelledby="hist-h" className="flex min-w-0 flex-col gap-5">
            <div className="flex flex-col gap-1">
              <SectionTitle id="hist-h">Price history</SectionTitle>
              <span className="text-body text-muted">
                {multiShop ? `Lowest price across your shops, tracked since ${since}` : `Tracked since ${since}`}
              </span>
            </div>
            <PriceHistoryChart
              history={item.history}
              targetPrice={item.alert?.enabled ? item.alertTriggerPrice : null}
              acrossShops={multiShop}
            />
            <p className="text-body text-ink-soft tabular-nums">
              Since {since}: lowest <strong className="font-semibold">{formatPrice(item.lowest)}</strong>, highest{" "}
              <strong className="font-semibold">{formatPrice(item.highest)}</strong>, average{" "}
              <strong className="font-semibold">{formatPrice(item.average)}</strong>.
            </p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
