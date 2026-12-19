"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

type NavLinkProps = { href: string; match: string[]; children: React.ReactNode };

const className =
  "flex items-center gap-2 px-3 py-[11px] text-body font-semibold text-muted-soft no-underline aria-[current=page]:text-ink aria-[current=page]:brand-underline";

/**
 * The pathname is request data, so the active state streams in behind
 * Suspense; the prerendered shell shows the same link without it.
 */
export function NavLink(props: NavLinkProps) {
  return (
    <Suspense
      fallback={
        <Link href={props.href} className={className}>
          {props.children}
        </Link>
      }
    >
      <ActiveNavLink {...props} />
    </Suspense>
  );
}

function ActiveNavLink({ href, match, children }: NavLinkProps) {
  const pathname = usePathname();
  const active = match.some((m) => (m === "/" ? pathname === "/" : pathname.startsWith(m)));
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={className}>
      {children}
    </Link>
  );
}
