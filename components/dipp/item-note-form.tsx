"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { saveItemNote, type ActionState } from "@/app/actions";
import { FieldError } from "./field";
import { Panel, SectionTitle } from "./panel";

/** The note people you share the list with see. Saves when you leave the field. */
export function ItemNoteForm({ itemId, note }: { itemId: string; note: string | null }) {
  const [state, action] = useActionState<ActionState, FormData>(saveItemNote, null);
  // Last value sent; null after a failed save so the next blur retries.
  const saved = useRef<string | null>(note ?? "");

  useEffect(() => {
    if (state?.ok) toast.success(state.message ?? "Saved");
    if (state?.error) saved.current = null;
  }, [state]);

  return (
    <Panel aria-labelledby="share-h" className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <SectionTitle id="share-h">For people you share with</SectionTitle>
        <p className="text-caption text-muted">
          Shown on your shared list. Reorder items on the list page to show what you want most.
        </p>
      </div>
      <form action={action} className="flex flex-col gap-2">
        <input type="hidden" name="itemId" value={itemId} />
        <label htmlFor="item-note" className="text-body font-semibold">
          Note
        </label>
        <textarea
          id="item-note"
          name="note"
          rows={3}
          maxLength={280}
          defaultValue={note ?? ""}
          placeholder="Size, colour, or anything that helps"
          aria-invalid={state?.error ? true : undefined}
          onBlur={(e) => {
            const value = e.currentTarget.value.trim();
            if (value === saved.current) return;
            saved.current = value;
            e.currentTarget.form?.requestSubmit();
          }}
          className="resize-y rounded-panel bg-surface-soft px-4.5 py-3.5 text-body text-ink placeholder:text-muted"
        />
        <FieldError>{state?.error}</FieldError>
      </form>
    </Panel>
  );
}
