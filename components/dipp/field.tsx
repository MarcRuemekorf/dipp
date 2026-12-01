import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Pill-shaped input shell. Put an icon and an <input> inside; the outline
 * sits on the shell (focus-within), so the input itself stays unstyled.
 */
const fieldVariants = cva(
  "flex items-center gap-2.5 rounded-control bg-surface-soft focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink has-aria-invalid:outline-2 has-aria-invalid:outline-target [&_input]:w-full [&_input]:min-w-0 [&_input]:bg-transparent [&_input]:text-ink [&_input]:placeholder:text-muted [&_input]:focus-visible:outline-none [&_svg]:size-5 [&_svg]:shrink-0 [&_svg]:text-muted",
  {
    variants: {
      size: {
        sm: "h-11 px-3.5 text-body",
        md: "h-13 px-4 text-body",
        lg: "h-14 px-5 text-heading font-semibold tracking-[-0.03em] tabular-nums [&_input]:font-semibold",
      },
    },
    defaultVariants: { size: "md" },
  },
);

export function Field({ className, size, ...props }: React.ComponentProps<"div"> & VariantProps<typeof fieldVariants>) {
  return <div className={cn(fieldVariants({ size }), className)} {...props} />;
}

export function FieldError({ children, ...props }: React.ComponentProps<"p">) {
  if (!children) return null;
  return (
    <p role="alert" className="text-caption font-medium text-target" {...props}>
      {children}
    </p>
  );
}

export function FieldHint(props: React.ComponentProps<"p">) {
  return <p className="text-caption text-muted" {...props} />;
}
