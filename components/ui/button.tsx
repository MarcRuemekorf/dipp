import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Slot } from "radix-ui";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-control font-semibold whitespace-nowrap select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[18px]",
  {
    variants: {
      variant: {
        primary: "bg-ink text-surface",
        secondary: "bg-control text-ink",
        ghost: "text-ink hover:bg-surface-soft",
        link: "text-ink hover:text-muted",
        destructive: "bg-danger-soft text-danger",
        // Confirms an action that can't be undone: delete list, delete account.
        danger: "bg-danger text-surface",
        // White with a coral→rose border: the guest page's call to action.
        brand: "border-2 brand-ring text-ink",
      },
      size: {
        sm: "h-11 px-4 text-body",
        md: "h-12 px-5 text-body",
        lg: "h-13 px-5.5 text-body",
        icon: "size-11",
        inline: "h-auto p-0 text-body",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "sm",
    },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "button";

  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { Button, buttonVariants };
