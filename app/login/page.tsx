import type { Metadata } from "next";
import { Suspense } from "react";
import { Panel } from "@/components/dipp/panel";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[420px] flex-col justify-center gap-6 px-4 py-12">
      <span className="text-title font-semibold tracking-[-0.02em]">Dipp</span>
      <Panel className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-heading font-semibold">Sign in</h1>
          <p className="text-body text-muted">We&apos;ll email you a link. No password needed.</p>
        </div>
        <Suspense>
          <LoginFormWithParams searchParams={searchParams} />
        </Suspense>
      </Panel>
    </main>
  );
}

async function LoginFormWithParams({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { next, error } = await searchParams;
  return (
    <LoginForm
      next={typeof next === "string" ? next : undefined}
      linkError={error === "link" ? "That link expired or was already used. Request a new one." : undefined}
    />
  );
}
