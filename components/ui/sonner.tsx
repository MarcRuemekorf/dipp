"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";
import { Loader2Icon } from "lucide-react";

/**
 * Toasts are a dark pill: ink background, white text, and a white pill for
 * the action ("Undo"). Unstyled, so sonner's own theme doesn't leak in.
 */
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      offset={32}
      mobileOffset={16}
      icons={{
        success: null,
        info: null,
        warning: null,
        error: null,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "flex min-h-14 w-full items-center gap-3 rounded-control bg-ink py-1.5 pr-1.5 pl-5 text-surface shadow-[0_12px_32px_rgb(18_20_23/0.24)]",
          title: "flex-1 py-2.5 text-body font-medium",
          description: "text-caption text-surface/80",
          icon: "empty:hidden",
          actionButton: "h-11 flex-none rounded-control bg-surface px-4 text-body font-semibold text-ink",
          cancelButton: "h-11 flex-none rounded-control px-4 text-body font-semibold text-surface",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
