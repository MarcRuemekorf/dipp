"use client";

import { Ellipsis, Link2, Trash2 } from "lucide-react";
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
import { ShareListDialog } from "./share-list-dialog";

export function ListMenu({
  wishlistId,
  name,
  shareToken,
}: {
  wishlistId: string;
  name: string;
  shareToken: string | null;
}) {
  const [confirming, setConfirming] = useState(false);
  const [sharing, setSharing] = useState(false);

  return (
    <>
      <Button variant="secondary" onClick={() => setSharing(true)}>
        Share list
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary" size="icon" aria-label="More options">
            <Ellipsis aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setSharing(true)}>
            <Link2 aria-hidden />
            Share list
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>
            <Trash2 aria-hidden />
            Delete list
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ShareListDialog
        wishlistId={wishlistId}
        name={name}
        shareToken={shareToken}
        open={sharing}
        onOpenChange={setSharing}
      />

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle className="text-title font-semibold">Delete “{name}”?</DialogTitle>
            <DialogDescription className="text-body text-muted">
              Its items and alerts are removed too. This can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <form action={deleteWishlist}>
              <input type="hidden" name="wishlistId" value={wishlistId} />
              <Button type="submit" variant="destructive" className="w-full">
                Delete list
              </Button>
            </form>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
