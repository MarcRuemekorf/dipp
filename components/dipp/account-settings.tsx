"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteAccount, signOut } from "@/app/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Panel, SectionTitle } from "./panel";

function Row({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-hairline not-first-of-type:border-t not-first-of-type:pt-5">
      <div className="flex max-w-[46ch] flex-col gap-0.5">
        <span className="text-body font-semibold">{title}</span>
        <span className="text-caption leading-[1.45] text-muted">{description}</span>
      </div>
      {children}
    </div>
  );
}

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

export function AccountSettings({ lists, items }: { lists: number; items: number }) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, startDelete] = useTransition();

  function confirmDelete() {
    startDelete(async () => {
      try {
        await deleteAccount();
      } catch {
        toast.error("Couldn't delete your account. Try again.");
      }
    });
  }

  return (
    <Panel aria-labelledby="account-h" className="flex flex-col gap-5">
      <SectionTitle id="account-h">Account</SectionTitle>
      <Row title="Sign out" description="Sign out on this device">
        <form action={signOut}>
          <Button type="submit" variant="secondary">
            Sign out
          </Button>
        </form>
      </Row>
      <Row
        title="Delete account"
        description="Deletes your wishlists, alerts and price history, and turns off your shared links. This can't be undone."
      >
        <Button variant="destructive" onClick={() => setConfirming(true)}>
          Delete account
        </Button>
      </Row>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent showCloseButton={false} role="alertdialog" className="gap-4 sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle>Delete your Dipp account?</DialogTitle>
            <DialogDescription className="text-ink-soft">
              This deletes your {plural(lists, "wishlist")}, {plural(items, "item")}, their alerts and price history,
              and turns off every shared link. You can&apos;t undo this.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button variant="danger" disabled={deleting} onClick={confirmDelete}>
              {deleting ? "Deleting…" : "Delete account"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
