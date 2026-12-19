"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const OPTIONS = [
  { value: "manual", label: "My order" },
  { value: "drop", label: "Biggest drop" },
  { value: "price", label: "Lowest price" },
  { value: "recent", label: "Recently added" },
];

export function SortSelect({ value }: { value: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function onChange(next: string) {
    const params = new URLSearchParams(searchParams);
    if (next === "manual") params.delete("sort");
    else params.set("sort", next);
    const qs = params.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
  }

  return (
    <div className="flex items-center gap-2 text-body text-muted">
      <span id="sort-label">Sort</span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger
          aria-labelledby="sort-label"
          className="h-11 gap-3 rounded-control border-0 bg-control pr-4.5 pl-4.5 text-body font-semibold text-ink data-[size=default]:h-11 [&_svg]:text-ink"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
