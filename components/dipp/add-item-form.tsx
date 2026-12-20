"use client";

import { CircleAlert, Link2 } from "lucide-react";
import { useActionState, useRef } from "react";
import { toast } from "sonner";
import { addFirstItem, addItem, type ActionState } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Field, FieldHint } from "./field";

/**
 * Paste a product link to track it. On a list it adds to that list; without
 * a `wishlistId` (the empty overview) it starts "My wishlist".
 */
export function AddItemForm({ wishlistId }: { wishlistId?: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const first = !wishlistId;
  // Toast as soon as the action answers: on the empty overview, the refresh that
  // follows replaces this form with the new list, so an effect might never run.
  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, formData) => {
    const result = await (wishlistId ? addItem : addFirstItem)(prev, formData);
    if (result?.ok) {
      formRef.current?.reset();
      toast.success(result.message ?? "Item added");
    }
    return result;
  }, null);

  const error = !pending && state?.error ? state : null;

  return (
    <form
      ref={formRef}
      action={action}
      className={cn("flex flex-col gap-3", first ? "w-full max-w-[560px]" : "rounded-panel bg-surface p-5")}
    >
      {wishlistId && <input type="hidden" name="wishlistId" value={wishlistId} />}
      <label htmlFor="add-url" className={first ? "sr-only" : "text-body font-semibold"}>
        {first ? "Product link" : "Add an item"}
      </label>
      <div className={cn("flex flex-wrap gap-2.5", first && "justify-center")}>
        <Field className={first ? "flex-[1_1_300px] px-5" : "flex-[1_1_360px]"}>
          {!first && <Link2 aria-hidden />}
          <input
            id="add-url"
            name="url"
            type="url"
            required
            placeholder={first ? "Paste a product link" : "Paste a product link from any shop"}
            aria-invalid={error ? true : undefined}
            aria-describedby="add-status"
          />
        </Field>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Adding…" : "Add item"}
        </Button>
      </div>
      <div id="add-status" aria-live="polite" className="text-left">
        {pending ? (
          <p className="flex items-center gap-2 text-caption text-ink-soft">
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.4}
              strokeLinecap="round"
              className="size-4 spin text-ink"
            >
              <path d="M21 12a9 9 0 1 1-6.2-8.6" />
            </svg>
            Reading the page. This takes a few seconds.
          </p>
        ) : error ? (
          <AddItemError title={error.errorTitle ?? error.error!} detail={error.errorTitle ? error.error : undefined} />
        ) : (
          !first && <FieldHint>We grab the name, price and image, then check the price every few hours.</FieldHint>
        )}
      </div>
    </form>
  );
}

/** The red box for a link we can't use; adding a shop shows the same one. */
export function AddItemError({ title, detail }: { title: string; detail?: string }) {
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-inner bg-danger-wash px-3.5 py-3">
      <CircleAlert aria-hidden className="mt-px size-[18px] flex-none text-danger" />
      <span className="flex flex-col gap-0.5">
        <strong className="text-body font-semibold text-danger-ink">{title}</strong>
        {detail && <span className="text-caption leading-[1.45] text-ink-soft">{detail}</span>}
      </span>
    </div>
  );
}
