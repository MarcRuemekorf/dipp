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

export function AccountSettings() {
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
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle className="text-title font-semibold">Delete your account?</DialogTitle>
            <DialogDescription className="text-body text-muted">
              Your wishlists, items, alerts and shared links are removed for good. This can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={deleting} onClick={confirmDelete}>
              {deleting ? "Deleting…" : "Delete account"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
