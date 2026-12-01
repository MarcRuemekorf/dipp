import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const tagVariants = cva("inline-flex items-center rounded-control font-semibold whitespace-nowrap tabular-nums", {
  variants: {
    tone: {
      drop: "bg-drop-soft text-drop",
      target: "bg-target-soft text-target",
      neutral: "bg-surface-soft text-ink-soft",
      ink: "bg-ink text-surface",
      plain: "font-medium text-muted",
    },
    size: {
      sm: "px-2 py-0.5 text-caption",
      md: "px-2.5 py-1 text-caption",
      lg: "px-2.5 py-1 text-body",
    },
  },
  defaultVariants: { tone: "neutral", size: "md" },
});

export type TagProps = React.ComponentProps<"span"> & VariantProps<typeof tagVariants>;

/** Small status label: "−15%", "5 alerts", "Target €299". */
export function Tag({ className, tone, size, ...props }: TagProps) {
  return <span className={cn(tagVariants({ tone, size }), className)} {...props} />;
}
