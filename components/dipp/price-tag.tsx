import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { formatPercent, formatPrice } from "@/lib/money";
import { Tag } from "./tag";

const priceVariants = cva("font-semibold tracking-[-0.03em] tabular-nums", {
  variants: {
    size: {
      sm: "text-title leading-tight",
      md: "text-heading leading-[1.1]",
      lg: "text-display leading-none",
    },
  },
  defaultVariants: { size: "md" },
});

export type PriceTagProps = React.ComponentProps<"span"> & VariantProps<typeof priceVariants> & { value: number };

/** A price in EUR, with digits that line up in lists. */
export function PriceTag({ value, size, className, ...props }: PriceTagProps) {
  return (
    <span className={cn(priceVariants({ size }), className)} {...props}>
      {formatPrice(value)}
    </span>
  );
}

/** "−15%" in green, "+4%" neutral, "No change" as plain text. */
export function ChangeTag({
  pct,
  suffix,
  size = "sm",
  ...props
}: { pct: number; /** " since added" */ suffix?: string } & Omit<React.ComponentProps<typeof Tag>, "tone">) {
  if (pct === 0) {
    return (
      <Tag tone="plain" size={size} className="px-0" {...props}>
        No change
      </Tag>
    );
  }
  return (
    <Tag tone={pct < 0 ? "drop" : "neutral"} size={size} {...props}>
      {formatPercent(pct)}
      {suffix}
    </Tag>
  );
}
