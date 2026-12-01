"use client";

import { Link2 } from "lucide-react";
import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { addItem, type ActionState } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldHint } from "./field";

export function AddItemForm({ wishlistId }: { wishlistId: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(addItem, null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
      toast.success("Item added. We'll keep an eye on the price.");
    }
  }, [state]);

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-3 rounded-panel bg-surface p-5">
      <input type="hidden" name="wishlistId" value={wishlistId} />
      <label htmlFor="add-url" className="text-body font-semibold">
        Add an item
      </label>
      <div className="flex flex-wrap gap-2.5">
        <Field className="flex-[1_1_360px]">
          <Link2 aria-hidden />
          <input
            id="add-url"
            name="url"
            type="url"
            required
            placeholder="Paste a product link from any shop"
            aria-invalid={state?.error ? true : undefined}
            aria-describedby={state?.error ? "add-url-error" : "add-url-hint"}
          />
        </Field>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Adding…" : "Add item"}
        </Button>
      </div>
      {state?.error ? (
        <FieldError id="add-url-error">{state.error}</FieldError>
      ) : (
        <FieldHint id="add-url-hint">
          We grab the name, price and image, then check the price every few hours.
        </FieldHint>
      )}
    </form>
  );
}
