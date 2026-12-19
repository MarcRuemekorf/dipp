"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { removeItems, restoreItems } from "@/app/actions";
import { Button } from "@/components/ui/button";
import type { ItemSnapshot } from "@/lib/validation";

/**
 * Remove the item without leaving its page, with an undo right where the
 * button was. Leaving the page keeps it removed.
 */
export function RemoveItemButton({ itemId, listName }: { itemId: string; listName: string }) {
  const [removed, setRemoved] = useState<ItemSnapshot[] | null>(null);
  const [pending, startTransition] = useTransition();

  function remove() {
    startTransition(async () => {
      try {
        const result = await removeItems([itemId], { stay: true });
        if (result.ok) setRemoved(result.snapshots);
      } catch {
        toast.error("Couldn't remove that.");
      }
    });
  }

  function undo() {
    if (!removed) return;
    startTransition(async () => {
      try {
        await restoreItems(removed);
        setRemoved(null);
      } catch {
        toast.error("Couldn't undo that.");
      }
    });
  }

  return (
    <>
      <Button variant="secondary" className="text-ink-soft" disabled={pending || removed !== null} onClick={remove}>
        Remove from list
      </Button>
      <div role="status" className="basis-full empty:hidden">
        {removed && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-inner bg-canvas py-1.5 pr-1.5 pl-4">
            <span className="text-body">Removed from {listName}. Its alert is off.</span>
            <Button className="bg-surface text-ink" disabled={pending} onClick={undo}>
              Undo
            </Button>
          </div>
        )}
      </div>
    </>
  );
}
