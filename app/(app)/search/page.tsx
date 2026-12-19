import type { Metadata } from "next";
import { Suspense } from "react";
import { NoMatches } from "@/components/dipp/header-search";
import { ItemRow } from "@/components/dipp/item-row";
import { PageHeader } from "@/components/dipp/panel";
import { PageSkeleton } from "@/components/dipp/page-skeleton";
import { searchItems } from "@/lib/data";

export const metadata: Metadata = { title: "Search" };

export default function SearchPage(props: PageProps<"/search">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Results {...props} />
    </Suspense>
  );
}

async function Results({ searchParams }: PageProps<"/search">) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const items = query ? await searchItems(query) : [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={query ? `Results for “${query}”` : "Search"}
        description={query && <p>{items.length} found</p>}
      />
      {items.length > 0 ? (
        <ul className="overflow-hidden rounded-panel bg-surface">
          {items.map((item) => (
            <ItemRow key={item.id} item={item} subtitle={`${item.listName} · ${item.shop}`} />
          ))}
        </ul>
      ) : (
        <p className="rounded-panel bg-surface p-6 text-body text-muted">
          {query ? <NoMatches query={query} /> : "Type in the search box to find items across your lists."}
        </p>
      )}
    </div>
  );
}
