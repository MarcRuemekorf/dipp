"use client";

import Link from "next/link";
import { ArrowUpToLine, ChevronDown, ChevronUp, Ellipsis, ExternalLink, GripVertical, Trash2 } from "lucide-react";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { moveItems, removeItems, reorderItems, restoreItems } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ItemView } from "@/lib/data";
import { dropOn, moveBy, moveTo } from "@/lib/reorder";
import type { ItemSnapshot } from "@/lib/validation";
import { ItemRow } from "./item-row";

type List = { id: string; name: string };

const plural = (n: number) => `${n} ${n === 1 ? "item" : "items"}`;

/**
 * A list's items with "My order" controls (drag handle, arrow keys, move
 * menu), selection for moving several at once, and undo for moves and removals.
 * `order` is every item id in the list, so moves work while a filter hides some.
 */
export function ItemList({
  wishlistId,
  items,
  order,
  otherLists,
  canReorder,
}: {
  wishlistId: string;
  items: ItemView[];
  order: string[];
  otherLists: List[];
  canReorder: boolean;
}) {
  const [optimisticOrder, setOptimisticOrder] = useOptimistic<readonly string[]>(order);
  const [, startTransition] = useTransition();
  const [selected, setSelected] = useState<string[]>([]);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: string; after: boolean } | null>(null);
  const [announcement, setAnnouncement] = useState("");
  // Moving a row's DOM node can drop focus; put it back on the handle that was used.
  const refocus = useRef<string | null>(null);
  useEffect(() => {
    if (!refocus.current) return;
    document.querySelector<HTMLElement>(`[data-handle="${refocus.current}"]`)?.focus();
    refocus.current = null;
  }, [optimisticOrder]);

  const rank = new Map(optimisticOrder.map((id, i) => [id, i]));
  const rows = canReorder ? [...items].sort((a, b) => rank.get(a.id)! - rank.get(b.id)!) : items;
  const nameOf = (id: string) => items.find((i) => i.id === id)?.name ?? "Item";
  const selectedIds = selected.filter((id) => rank.has(id));

  function saveOrder(next: readonly string[], movedId: string, message?: string) {
    if (next === optimisticOrder) return;
    const position = next.indexOf(movedId) + 1;
    setAnnouncement(`Moved ${nameOf(movedId)} to position ${position} of ${next.length}`);
    startTransition(async () => {
      setOptimisticOrder(next);
      try {
        await reorderItems(wishlistId, [...next]);
        if (message) toast.success(message);
      } catch {
        toast.error("Couldn't save the new order.");
      }
    });
  }

  function undoable(result: Awaited<ReturnType<typeof moveItems>>, message: string) {
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    setSelected([]);
    const snapshots: ItemSnapshot[] = result.snapshots;
    toast.success(message, {
      action: {
        label: "Undo",
        onClick: () =>
          startTransition(async () => {
            try {
              await restoreItems(snapshots);
            } catch {
              toast.error("Couldn't undo that.");
            }
          }),
      },
    });
  }

  function move(ids: string[], to: List) {
    startTransition(async () => {
      try {
        undoable(await moveItems(ids, to.id), `Moved ${plural(ids.length)} to ${to.name}`);
      } catch {
        toast.error("Couldn't move that.");
      }
    });
  }

  function remove(id: string) {
    startTransition(async () => {
      try {
        undoable(await removeItems([id]), "Removed 1 item");
      } catch {
        toast.error("Couldn't remove that.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {selectedIds.length > 0 && (
        <div
          role="region"
          aria-label="Selected items"
          className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[32px] bg-ink py-2.5 pr-2.5 pl-5 text-surface"
        >
          <span className="mr-auto text-body font-semibold">{plural(selectedIds.length)} selected</span>
          {otherLists.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button className="bg-surface text-ink hover:bg-surface-soft">Move to list</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {otherLists.map((list) => (
                  <DropdownMenuItem key={list.id} onSelect={() => move(selectedIds, list)}>
                    {list.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <Button variant="ghost" className="text-surface hover:bg-surface/10" onClick={() => setSelected([])}>
            Clear selection
          </Button>
        </div>
      )}

      <ul className="overflow-hidden rounded-panel bg-surface" onDragEnd={() => setDragging(null)}>
        {rows.map((item) => {
          const index = rank.get(item.id)!;
          const isFirst = index === 0;
          const isLast = index === optimisticOrder.length - 1;
          const isTarget = dropTarget?.id === item.id && dragging !== item.id;
          return (
            <ItemRow
              key={item.id}
              item={item}
              data-dragging={dragging === item.id || undefined}
              className={
                isTarget
                  ? dropTarget.after
                    ? "shadow-[inset_0_-2px_0_var(--color-ink)]"
                    : "shadow-[inset_0_2px_0_var(--color-ink)]"
                  : "data-dragging:opacity-50"
              }
              onDragOver={(e) => {
                if (!dragging) return;
                e.preventDefault();
                const box = e.currentTarget.getBoundingClientRect();
                setDropTarget({ id: item.id, after: e.clientY > box.top + box.height / 2 });
              }}
              onDragLeave={() => setDropTarget((t) => (t?.id === item.id ? null : t))}
              onDrop={(e) => {
                e.preventDefault();
                if (dragging && dropTarget) {
                  saveOrder(dropOn(optimisticOrder, dragging, dropTarget.id, dropTarget.after), dragging);
                }
                setDragging(null);
                setDropTarget(null);
              }}
              leading={
                <>
                  {canReorder && (
                    <button
                      type="button"
                      draggable
                      data-handle={item.id}
                      title="Drag to reorder"
                      aria-label={`Reorder ${item.name}, position ${index + 1}. Use the arrow keys to move.`}
                      className="-mx-1 flex h-11 w-8 cursor-grab items-center justify-center rounded-control text-placeholder active:cursor-grabbing"
                      onDragStart={(e) => {
                        const row = e.currentTarget.closest("li")!;
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setDragImage(row, 24, row.offsetHeight / 2);
                        setDragging(item.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                        e.preventDefault();
                        refocus.current = item.id;
                        saveOrder(moveBy(optimisticOrder, item.id, e.key === "ArrowUp" ? -1 : 1), item.id);
                      }}
                    >
                      <GripVertical aria-hidden className="size-4" />
                    </button>
                  )}
                  <label className="flex size-11 items-center justify-center">
                    <Checkbox
                      checked={selected.includes(item.id)}
                      onCheckedChange={(on) =>
                        setSelected((s) => (on === true ? [...s, item.id] : s.filter((id) => id !== item.id)))
                      }
                      aria-label={`Select ${item.name}`}
                      className="size-5"
                    />
                  </label>
                </>
              }
              menu={
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" aria-label={`Options for ${item.name}`}>
                      <Ellipsis aria-hidden />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-60">
                    <DropdownMenuItem asChild>
                      <Link href={`/items/${item.id}`} className="no-underline">
                        <ExternalLink aria-hidden />
                        Open item
                      </Link>
                    </DropdownMenuItem>
                    {canReorder && (
                      <>
                        <DropdownMenuItem
                          disabled={isFirst}
                          onSelect={() => saveOrder(moveTo(optimisticOrder, item.id, 0), item.id, "Moved to the top")}
                        >
                          <ArrowUpToLine aria-hidden />
                          Move to top
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={isFirst}
                          onSelect={() => saveOrder(moveBy(optimisticOrder, item.id, -1), item.id)}
                        >
                          <ChevronUp aria-hidden />
                          Move up
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={isLast}
                          onSelect={() => saveOrder(moveBy(optimisticOrder, item.id, 1), item.id)}
                        >
                          <ChevronDown aria-hidden />
                          Move down
                        </DropdownMenuItem>
                      </>
                    )}
                    <DropdownMenuSeparator />
                    {otherLists.length > 0 && (
                      <DropdownMenuSub>
                        <DropdownMenuSubTrigger>Move to list</DropdownMenuSubTrigger>
                        <DropdownMenuSubContent>
                          <DropdownMenuLabel className="text-caption font-normal text-muted">Move to</DropdownMenuLabel>
                          {otherLists.map((list) => (
                            <DropdownMenuItem key={list.id} onSelect={() => move([item.id], list)}>
                              {list.name}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuSubContent>
                      </DropdownMenuSub>
                    )}
                    <DropdownMenuItem variant="destructive" onSelect={() => remove(item.id)}>
                      <Trash2 aria-hidden />
                      Remove from list
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              }
            />
          );
        })}
      </ul>

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
