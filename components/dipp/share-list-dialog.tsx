"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { setListSharing } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { sharePath } from "@/lib/share";
import { Field } from "./field";

export function ShareListDialog({
  wishlistId,
  name,
  shareToken,
  open,
  onOpenChange,
}: {
  wishlistId: string;
  name: string;
  shareToken: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [token, setToken] = useState(shareToken);
  const [pending, startTransition] = useTransition();
  // The dialog only renders on the client once opened, so window is available here.
  const url = token ? new URL(sharePath(name, token), window.location.origin).toString() : null;

  function toggle(shared: boolean) {
    startTransition(async () => {
      try {
        setToken(await setListSharing(wishlistId, shared));
      } catch {
        toast.error("Couldn't change sharing. Try again.");
      }
    });
  }

  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy. Select the link and copy it yourself.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="gap-5">
        <DialogHeader>
          <DialogTitle className="text-title font-semibold">Share {name}</DialogTitle>
          <DialogDescription className="text-body text-muted">
            People with the link see your items, prices, price drops, notes and priorities. They can&apos;t see your
            alerts or change anything.
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-11 items-center justify-between gap-3">
          <span id="share-switch-label" className="text-body font-semibold">
            Anyone with the link can view
          </span>
          <Switch
            checked={token !== null}
            onCheckedChange={toggle}
            disabled={pending}
            aria-labelledby="share-switch-label"
          />
        </div>

        {url && (
          <>
            <div className="flex gap-2">
              <Field size="md" className="min-w-0 flex-1">
                <label htmlFor="share-link" className="sr-only">
                  Share link
                </label>
                <input id="share-link" readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
              </Field>
              <Button size="lg" onClick={copy}>
                Copy link
              </Button>
            </div>
            <a href={url} target="_blank" rel="noopener" className="self-start text-body font-semibold">
              Preview what others see
            </a>
          </>
        )}

        <div className="flex justify-end">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
