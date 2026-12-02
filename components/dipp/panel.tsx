import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Package } from "lucide-react";

const panelVariants = cva("rounded-panel bg-surface", {
  variants: {
    padding: { none: "overflow-hidden", sm: "p-4", md: "p-5", lg: "p-6" },
  },
  defaultVariants: { padding: "lg" },
});

export function Panel({
  className,
  padding,
  ...props
}: React.ComponentProps<"section"> & VariantProps<typeof panelVariants>) {
  return <section className={cn(panelVariants({ padding }), className)} {...props} />;
}

/** Small stat tile inside a panel: "Lowest since added €329". */
export function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 rounded-inner bg-canvas p-3.5">
      <span className="text-caption text-muted">{label}</span>
      {children}
    </div>
  );
}

const thumbVariants = cva("flex flex-none items-center justify-center overflow-hidden rounded-inner bg-surface-soft", {
  variants: {
    size: { sm: "size-16", md: "size-18", lg: "size-40", fill: "h-18 w-full" },
  },
  defaultVariants: { size: "sm" },
});

/** Product image, or a quiet placeholder when the shop gave us none. */
export function Thumb({
  src,
  alt = "",
  size,
  className,
}: { src?: string | null; alt?: string; className?: string } & VariantProps<typeof thumbVariants>) {
  return (
    <div className={cn(thumbVariants({ size }), className)}>
      {src ? (
        // Shop images come from arbitrary hosts, so next/image would need an open allow-list.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} className="size-full object-contain" loading="lazy" />
      ) : (
        <Package aria-hidden className="size-1/3 max-h-12 max-w-12 stroke-[1.4] text-placeholder" />
      )}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-heading font-semibold">{title}</h1>
        {description && <div className="flex flex-wrap gap-x-5 gap-y-2 text-body text-muted">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function SectionTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return <h2 className={cn("text-title font-semibold", className)} {...props} />;
}
