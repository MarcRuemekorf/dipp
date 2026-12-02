import Link from "next/link";
import { Suspense } from "react";
import { Search } from "lucide-react";
import { getProfile, getUnreadCount } from "@/lib/data";
import { AccountMenu } from "./account-menu";
import { NavLink } from "./nav-link";
import { Tag } from "./tag";

export function SiteHeader() {
  return (
    <header className="bg-surface">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-8 gap-y-3 px-4 py-3 sm:px-6">
        <Link href="/" className="text-title font-semibold tracking-[-0.02em] text-ink no-underline">
          Dipp
        </Link>
        <nav aria-label="Main" className="flex flex-auto gap-1">
          <NavLink href="/" match={["/", "/lists", "/items"]}>
            Wishlists
          </NavLink>
          <NavLink href="/alerts" match={["/alerts"]}>
            Alerts
            <Suspense>
              <UnreadBadge />
            </Suspense>
          </NavLink>
        </nav>
        <form
          action="/search"
          role="search"
          className="order-last flex h-11 min-w-45 flex-[1_1_100%] items-center gap-2 rounded-control bg-surface-soft px-3.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink sm:order-none sm:flex-[0_1_280px]"
        >
          <Search aria-hidden className="size-[18px] text-muted" />
          <label htmlFor="site-search" className="sr-only">
            Search items
          </label>
          <input
            id="site-search"
            name="q"
            type="search"
            placeholder="Search items"
            className="w-full bg-transparent text-body text-ink placeholder:text-muted focus-visible:outline-none"
          />
        </form>
        <Suspense fallback={<div className="size-11 rounded-control bg-ink" />}>
          <Account />
        </Suspense>
      </div>
    </header>
  );
}

async function UnreadBadge() {
  const count = await getUnreadCount();
  if (count === 0) return null;
  return (
    <Tag tone="ink" size="sm">
      {count}
      <span className="sr-only"> unread</span>
    </Tag>
  );
}

async function Account() {
  const { name, email } = await getProfile();
  return <AccountMenu name={name} email={email} />;
}
