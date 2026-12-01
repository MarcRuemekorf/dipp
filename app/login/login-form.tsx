"use client";

import { useActionState } from "react";
import { signIn, type ActionState } from "@/app/actions";
import { Field, FieldError } from "@/components/dipp/field";
import { Button } from "@/components/ui/button";

export function LoginForm({ next, linkError }: { next?: string; linkError?: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(signIn, null);

  if (state?.ok) {
    return (
      <p role="status" className="rounded-inner bg-drop-soft p-4 text-body text-drop">
        {state.message}
      </p>
    );
  }

  const error = state?.error ?? linkError;
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="next" value={next ?? ""} />
      <label htmlFor="email" className="text-body font-semibold">
        Email
      </label>
      <Field size="md">
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@example.com"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "email-error" : undefined}
        />
      </Field>
      <FieldError id="email-error">{error}</FieldError>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Sending…" : "Email me a link"}
      </Button>
    </form>
  );
}
