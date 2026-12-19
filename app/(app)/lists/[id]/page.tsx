import Link from "next/link";
import { Link2 } from "lucide-react";
import { Suspense } from "react";
import { AddItemForm } from "@/components/dipp/add-item-form";
import { Breadcrumbs } from "@/components/dipp/breadcrumbs";
import { ItemList } from "@/components/dipp/item-list";
import { ListMenu } from "@/components/dipp/list-menu";
import { PageHeader } from "@/components/dipp/panel";
import { PageSkeleton } from "@/components/dipp/page-skeleton";
import { Pill, PillCount } from "@/components/dipp/pill";
import { SortSelect } from "@/components/dipp/sort-select";
import { getWishlist, type ListFilter, type ListSort } from "@/lib/data";
import { formatPrice } from "@/lib/money";

const FILTERS: { id: ListFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "drop", label: "Price dropped" },
  { id: "alert", label: "Alert set" },
];

export default function ListPage(props: PageProps<"/lists/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <List {...props} />
    </Suspense>
  );
}

async function List({ params, searchParams }: PageProps<"/lists/[id]">) {
  const { id } = await params;
  const query = await searchParams;
  const filter = (FILTERS.find((f) => f.id === query.filter)?.id ?? "all") as ListFilter;
  const sort = (["drop", "price", "recent"].includes(String(query.sort)) ? query.sort : "manual") as ListSort;
  const list = await getWishlist(id, filter, sort);
  const counts: Record<ListFilter, number> = { all: list.count, drop: list.drops, alert: list.alerts };

  const hrefFor = (f: ListFilter) => {
    const next = new URLSearchParams();
    if (f !== "all") next.set("filter", f);
    if (sort !== "manual") next.set("sort", sort);
    const qs = next.toString();
    return `/lists/${list.id}${qs ? `?${qs}` : ""}`;
  };

  return (
    <div className="flex flex-col gap-7">
      <Breadcrumbs trail={[{ href: "/", label: "Wishlists" }]} current={list.name} />

      <PageHeader
        title={list.name}
        description={
          <>
            <span>{list.countLabel}</span>
            <span className="tabular-nums">{formatPrice(list.total)} total</span>
            {list.saved > 0 && (
              <span className="font-semibold text-drop tabular-nums">{formatPrice(list.saved)} saved on drops</span>
            )}
            {list.shareToken && (
              <span className="inline-flex items-center gap-1.5">
                <Link2 aria-hidden className="size-[15px]" />
                Shared by link
              </span>
            )}
          </>
        }
        actions={
          <ListMenu wishlistId={list.id} name={list.name} shareToken={list.shareToken} countLabel={list.countLabel} />
        }
      />

      <AddItemForm wishlistId={list.id} />

      {list.count === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-panel bg-surface px-6 py-10 text-center">
          <h2 className="text-title font-semibold">This list is empty</h2>
          <p className="max-w-[44ch] text-body leading-normal text-muted">
            Paste a product link above to start tracking its price. You can also move items here from your other lists.
          </p>
        </div>
      )}

      {list.count > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav aria-label="Filter items" className="flex flex-wrap gap-2">
              {FILTERS.map((f) => (
                <Pill key={f.id} asChild>
                  <Link
                    href={hrefFor(f.id)}
                    aria-current={f.id === filter ? "page" : undefined}
                    className="no-underline"
                  >
                    {f.label} <PillCount>{counts[f.id]}</PillCount>
                  </Link>
                </Pill>
              ))}
            </nav>
            <SortSelect value={sort} />
          </div>

          {list.items.length > 0 ? (
            <ItemList
              wishlistId={list.id}
              items={list.items}
              order={list.order}
              otherLists={list.otherLists}
              canReorder={sort === "manual"}
            />
          ) : (
            <p className="rounded-panel bg-surface p-6 text-body text-muted">No items match this filter.</p>
          )}
        </>
      )}
    </div>
  );
}
