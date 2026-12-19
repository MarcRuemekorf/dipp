"use client";

import { Ellipsis } from "lucide-react";
import { useState } from "react";
import { deleteWishlist } from "@/app/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { RenameListDialog } from "./rename-list-dialog";
import { ShareListDialog } from "./share-list-dialog";

export function ListMenu({
  wishlistId,
  name,
  shareToken,
  countLabel,
}: {
  wishlistId: string;
  name: string;
  shareToken: string | null;
  /** "7 items", for the delete confirmation. */
  countLabel: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [renaming, setRenaming] = useState(false);

  return (
    <>
      <Button variant="secondary" onClick={() => setSharing(true)}>
        Share list
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary" size="icon" aria-label="List options">
            <Ellipsis aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setRenaming(true)}>Rename list</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setSharing(true)}>Share list</DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>
            Delete list
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <RenameListDialog wishlistId={wishlistId} name={name} open={renaming} onOpenChange={setRenaming} />

      <ShareListDialog
        wishlistId={wishlistId}
        name={name}
        shareToken={shareToken}
        open={sharing}
        onOpenChange={setSharing}
      />

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent showCloseButton={false} role="alertdialog" className="gap-4">
          <DialogHeader>
            <DialogTitle>Delete {name}?</DialogTitle>
            <DialogDescription className="text-ink-soft">
              This deletes {countLabel}, their alerts and price history, and turns off the shared link. You can&apos;t
              undo this.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <form action={deleteWishlist}>
              <input type="hidden" name="wishlistId" value={wishlistId} />
              <Button type="submit" variant="danger">
                Delete list
              </Button>
            </form>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
