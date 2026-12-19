"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search } from "lucide-react";
import { Suspense, useEffect, useRef, useState } from "react";
import { suggestItems, type SearchSuggestion } from "@/app/actions";

const DEBOUNCE_MS = 200;

const wrapperClass = "relative order-last min-w-45 flex-[1_1_100%] sm:order-none sm:flex-[0_1_300px]";

/**
 * Search across all lists. Typing shows the first matches in a dropdown;
 * Enter still submits to /search, so it works without JavaScript too.
 * The pathname is request data, so the live part streams in behind Suspense;
 * the prerendered shell shows the plain form.
 */
export function HeaderSearch() {
  return (
    <Suspense
      fallback={
        <div className={wrapperClass}>
          <SearchForm />
        </div>
      }
    >
      <LiveSearch />
    </Suspense>
  );
}

function SearchForm(props: React.ComponentProps<"input">) {
  return (
    <form
      action="/search"
      role="search"
      className="flex h-11 items-center gap-2 rounded-control bg-surface-soft px-3.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink"
    >
      <Search aria-hidden className="size-[18px] text-muted" />
      <label htmlFor="site-search" className="sr-only">
        Search all lists
      </label>
      <input
        id="site-search"
        name="q"
        type="search"
        autoComplete="off"
        placeholder="Search all lists"
        className="w-full bg-transparent text-body text-ink placeholder:text-muted focus-visible:outline-none"
        {...props}
      />
    </form>
  );
}

function LiveSearch() {
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ query: string; items: SearchSuggestion[] } | null>(null);
  // The page the dropdown was opened on: navigating (opening a result) closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const latest = useRef("");

  const trimmed = query.trim();

  useEffect(() => {
    latest.current = trimmed;
    if (!trimmed) return;
    const timer = setTimeout(async () => {
      try {
        const items = await suggestItems(trimmed);
        // Only the answer to the newest query counts.
        if (latest.current === trimmed) setResults({ query: trimmed, items });
      } catch {
        // The dropdown is a shortcut; Enter still leads to the full results.
      }
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [trimmed]);

  const shown = openOn === pathname && trimmed !== "" && results?.query === trimmed;

  return (
    <div
      className={wrapperClass}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpenOn(null);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpenOn(null);
      }}
    >
      <SearchForm
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpenOn(pathname);
        }}
        onFocus={() => setOpenOn(pathname)}
        aria-controls="search-results"
      />
      {shown && (
        <div
          id="search-results"
          role="region"
          aria-label="Search results"
          className="absolute inset-x-0 top-13 z-40 flex min-w-75 flex-col rounded-panel bg-surface p-2 shadow-[0_12px_32px_rgb(18_20_23/0.16)]"
        >
          {results.items.length > 0 ? (
            results.items.map((item) => (
              <Link
                key={item.id}
                href={`/items/${item.id}`}
                className="flex min-h-11 items-center justify-between gap-3 rounded-inner px-3.5 py-2 text-ink no-underline hover:bg-canvas"
              >
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate text-body font-semibold">{item.name}</span>
                  <span className="truncate text-caption text-muted">{item.listName}</span>
                </span>
                <span className="text-body font-semibold tabular-nums">{item.price}</span>
              </Link>
            ))
          ) : (
            <p role="status" className="px-3.5 py-3 text-body leading-[1.45] text-ink-soft">
              <NoMatches query={results.query} />
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function NoMatches({ query }: { query: string }) {
  return <>No items match “{query}”. Search looks at item and shop names in all your lists.</>;
}
