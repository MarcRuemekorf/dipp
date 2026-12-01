import Link from "next/link";
import { Fragment } from "react";

export function Breadcrumbs({ trail, current }: { trail: { href: string; label: string }[]; current: string }) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap gap-2 text-body text-muted">
      {trail.map((crumb) => (
        <Fragment key={crumb.href}>
          <Link href={crumb.href} className="font-medium no-underline">
            {crumb.label}
          </Link>
          <span aria-hidden>/</span>
        </Fragment>
      ))}
      <span aria-current="page" className="font-medium text-ink">
        {current}
      </span>
    </nav>
  );
}
