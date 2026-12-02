import Link from "next/link";
import { Bell, ChevronRight } from "lucide-react";
import type { ItemView } from "@/lib/data";
import { Thumb } from "./panel";
import { ChangeTag, PriceTag } from "./price-tag";

export function ItemRow({ item, subtitle }: { item: ItemView; subtitle?: string }) {
  const href = `/items/${item.id}`;
  return (
    <li className="flex flex-wrap items-center gap-4 border-b border-hairline px-5 py-4 last:border-b-0">
      <Thumb src={item.imageUrl} />
      <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-1">
        <Link href={href} className="text-body font-semibold text-ink no-underline">
          {item.name}
        </Link>
        <span className="text-caption text-muted">{subtitle ?? item.shop}</span>
        {item.note && <span className="text-caption text-ink-soft">Note: {item.note}</span>}
      </div>
      <div className="flex flex-[0_0_150px] flex-col items-start gap-1">
        <PriceTag value={item.price} size="sm" />
        <ChangeTag pct={item.pct} />
      </div>
      <div className="flex-[0_0_170px]">
        {item.alertLabel ? (
          <span className="inline-flex items-center gap-1.5 text-body font-medium text-ink-soft">
            <Bell aria-hidden className="size-4 text-ink" />
            {item.alertLabel}
          </span>
        ) : (
          <Link href={`${href}#alert`} className="text-body font-semibold no-underline">
            + Set alert
          </Link>
        )}
      </div>
      <Link
        href={href}
        aria-label={`Open ${item.name}`}
        className="flex size-11 items-center justify-center rounded-control text-muted"
      >
        <ChevronRight aria-hidden className="size-[18px]" />
      </Link>
    </li>
  );
}
