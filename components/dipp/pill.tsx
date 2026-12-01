import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Slot } from "radix-ui";

/**
 * Toggleable pill. Selection is driven by aria-pressed (or aria-current for
 * links), so the visual state always matches what assistive tech hears.
 */
const pillVariants = cva(
  "inline-flex items-center justify-center gap-1.5 rounded-control font-semibold whitespace-nowrap transition-colors",
  {
    variants: {
      variant: {
        // Filter chips: "All 7", "Price dropped 2"
        chip: "h-11 bg-control px-4 text-body text-ink-soft hover:bg-surface-soft aria-pressed:bg-ink aria-pressed:text-surface aria-[current=page]:bg-ink aria-[current=page]:text-surface",
        // Tabs inside a segmented control track
        segment:
          "h-11 text-body text-muted aria-pressed:bg-surface aria-pressed:text-ink aria-pressed:shadow-[0_1px_2px_rgb(15_17_21/0.12)]",
        // Percentage presets: 5% 10% 15% 20%
        preset:
          "h-12 bg-control text-body text-ink-soft ring-inset aria-pressed:bg-surface-soft aria-pressed:text-ink aria-pressed:ring-[1.5px] aria-pressed:ring-ink",
      },
    },
    defaultVariants: { variant: "chip" },
  },
);

export type PillProps = React.ComponentProps<"button"> & VariantProps<typeof pillVariants> & { asChild?: boolean };

export function Pill({ className, variant, asChild, type = "button", ...props }: PillProps) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp type={asChild ? undefined : type} className={cn(pillVariants({ variant }), className)} {...props} />;
}

/** The grey track that holds segment pills. */
export function SegmentedControl({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="group"
      className={cn("grid auto-cols-fr grid-flow-col gap-1 rounded-control bg-control p-1", className)}
      {...props}
    />
  );
}

export function PillCount({ className, ...props }: React.ComponentProps<"span">) {
  return <span className={cn("opacity-70", className)} {...props} />;
}
