"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { renameWishlist, type ActionState } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldError } from "./field";

export function RenameListDialog({
  wishlistId,
  name,
  open,
  onOpenChange,
}: {
  wishlistId: string;
  name: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(renameWishlist, null);

  useEffect(() => {
    if (!state?.ok) return;
    toast.success(state.message ?? "Saved");
    onOpenChange(false);
  }, [state, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="gap-5">
        <DialogHeader>
          <DialogTitle className="text-title font-semibold">Rename list</DialogTitle>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-5">
          <input type="hidden" name="wishlistId" value={wishlistId} />
          <div className="flex flex-col gap-2">
            <label htmlFor="list-name" className="text-body font-semibold">
              List name
            </label>
            <Field>
              <input
                id="list-name"
                name="name"
                required
                maxLength={80}
                defaultValue={name}
                autoFocus
                aria-invalid={state?.error ? true : undefined}
              />
            </Field>
            <FieldError>{state?.error}</FieldError>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save name"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
