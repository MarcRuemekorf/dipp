import { ArrowUpRight } from "lucide-react";
import { Suspense } from "react";
import { removeItem } from "@/app/actions";
import { AlertForm } from "@/components/dipp/alert-form";
import { Breadcrumbs } from "@/components/dipp/breadcrumbs";
import { ItemNoteForm } from "@/components/dipp/item-note-form";
import { Panel, SectionTitle, Stat, Thumb } from "@/components/dipp/panel";
import { PageSkeleton } from "@/components/dipp/page-skeleton";
import { PriceHistoryChart } from "@/components/dipp/price-history-chart";
import { ChangeTag, PriceTag } from "@/components/dipp/price-tag";
import { Button } from "@/components/ui/button";
import { getItem } from "@/lib/data";
import { RelativeTime } from "@/components/dipp/relative-time";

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
  const item = await getItem(id);
  const isLowest = item.price <= item.lowest && item.history.length > 1;

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumbs
        trail={[
          { href: "/", label: "Wishlists" },
          { href: `/lists/${item.wishlist.id}`, label: item.wishlist.name },
        ]}
        current={item.name}
      />

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
          <Panel className="flex flex-wrap items-center gap-6">
            <Thumb src={item.imageUrl} alt={item.name} size="lg" />
            <div className="flex flex-[1_1_260px] flex-col gap-2.5">
              <span className="text-body text-muted">{item.shop}</span>
              <h1 className="text-heading font-semibold">{item.name}</h1>
              <div className="flex flex-wrap items-baseline gap-2.5">
                <PriceTag value={item.price} size="lg" />
                {item.pct !== 0 && <ChangeTag pct={item.pct} size="lg" className="self-start" />}
              </div>
              {isLowest && <span className="text-body text-ink-soft">Lowest price since you added it</span>}
              {item.lastCheckedAt && (
                <span className="text-caption text-muted">
                  Checked <RelativeTime date={item.lastCheckedAt} />
                </span>
              )}
              <div className="mt-1 flex flex-wrap gap-2">
                <Button asChild>
                  <a href={item.url} target="_blank" rel="noopener noreferrer nofollow" className="no-underline">
                    Go to shop
                    <ArrowUpRight aria-hidden className="size-4" />
                  </a>
                </Button>
                <form action={removeItem}>
                  <input type="hidden" name="itemId" value={item.id} />
                  <Button type="submit" variant="secondary">
                    Remove
                  </Button>
                </form>
              </div>
            </div>
          </Panel>

          <Panel aria-labelledby="hist-h" className="flex flex-col gap-5">
            <div className="flex flex-col gap-1">
              <SectionTitle id="hist-h">Price history</SectionTitle>
              <span className="text-body text-muted">Tracked since {day.format(Date.parse(item.addedAt))}</span>
            </div>
            <PriceHistoryChart
              history={item.history}
              targetPrice={item.alert?.enabled ? item.alertTriggerPrice : null}
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Stat label="Lowest since added">
                <PriceTag value={item.lowest} size="sm" />
              </Stat>
              <Stat label="Highest since added">
                <PriceTag value={item.highest} size="sm" />
              </Stat>
              <Stat label="Average since added">
                <PriceTag value={item.average} size="sm" />
              </Stat>
            </div>
          </Panel>
        </div>

        <div className="flex flex-[1_1_340px] flex-col gap-6">
          <AlertForm
            itemId={item.id}
            price={item.price}
            lowest={item.lowest}
            alert={
              item.alert
                ? {
                    type: item.alert.type,
                    threshold: item.alert.threshold,
                    enabled: item.alert.enabled,
                    email: item.alert.email,
                  }
                : null
            }
          />
          <ItemNoteForm itemId={item.id} note={item.note} />
        </div>
      </div>
    </div>
  );
}
