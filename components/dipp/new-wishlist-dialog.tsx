"use client";

import { Plus } from "lucide-react";
import { useActionState } from "react";
import { createWishlist, type ActionState } from "@/app/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError } from "./field";

export function NewWishlistDialog() {
  const [state, action, pending] = useActionState<ActionState, FormData>(createWishlist, null);

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="md">
          <Plus aria-hidden strokeWidth={2.4} />
          New wishlist
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-title font-semibold">New wishlist</DialogTitle>
          <DialogDescription className="text-body text-muted">
            Group items by room, occasion or person.
          </DialogDescription>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-3">
          <label htmlFor="wishlist-name" className="text-body font-semibold">
            Name
          </label>
          <Field>
            <input
              id="wishlist-name"
              name="name"
              required
              maxLength={80}
              placeholder="Home office"
              autoFocus
              aria-invalid={state?.error ? true : undefined}
            />
          </Field>
          <FieldError>{state?.error}</FieldError>
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? "Creating…" : "Create list"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
