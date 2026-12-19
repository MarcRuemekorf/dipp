"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { updateProfile, type ActionState } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { initials } from "@/lib/initials";
import { Field, FieldError, FieldHint } from "./field";
import { Panel, SectionTitle } from "./panel";

export function ProfileForm({ name, email }: { name: string | null; email: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateProfile, null);
  const [draft, setDraft] = useState(name ?? "");

  useEffect(() => {
    if (state?.ok) toast.success(state.message ?? "Saved");
  }, [state]);

  return (
    <Panel aria-labelledby="profile-h">
      <form action={action} className="flex flex-col gap-5">
        <SectionTitle id="profile-h">Profile</SectionTitle>
        <div
          aria-hidden
          className="flex size-18 items-center justify-center rounded-control border-3 brand-ring text-title font-semibold text-ink"
        >
          {initials(draft, email)}
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="profile-name" className="text-body font-semibold">
            Name
          </label>
          <Field>
            <input
              id="profile-name"
              name="name"
              autoComplete="name"
              maxLength={50}
              defaultValue={name ?? ""}
              onChange={(e) => setDraft(e.target.value)}
              aria-invalid={state?.error ? true : undefined}
            />
          </Field>
          <FieldError>{state?.error}</FieldError>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="profile-email" className="text-body font-semibold">
            Email
          </label>
          <Field>
            <input id="profile-email" type="email" value={email} readOnly aria-describedby="profile-email-hint" />
          </Field>
          <FieldHint id="profile-email-hint">Used to sign in and for alert emails.</FieldHint>
        </div>
        <div className="flex justify-end">
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </form>
    </Panel>
  );
}
