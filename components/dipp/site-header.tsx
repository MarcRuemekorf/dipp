import { Suspense } from "react";
import { getProfile, getUnreadCount } from "@/lib/data";
import { AccountMenu } from "./account-menu";
import { HeaderSearch } from "./header-search";
import { Logo } from "./logo";
import { NavLink } from "./nav-link";
import { Tag } from "./tag";

export function SiteHeader() {
  return (
    <header className="bg-surface">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-3 gap-y-3 px-4 py-3 sm:gap-x-8 sm:px-6">
        <Logo />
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
        <HeaderSearch />
        <Suspense fallback={<div className="size-11 rounded-control border-2 brand-ring" />}>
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
