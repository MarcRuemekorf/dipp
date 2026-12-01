import { expect, type Page } from "@playwright/test";
import { createAdminClient } from "@/lib/supabase/admin";

const MAILPIT = "http://127.0.0.1:54324";
export const SHOP = "http://127.0.0.1:4010";

export const admin = () => createAdminClient();

export async function setShopPrice(price: number) {
  await fetch(`${SHOP}/price`, { method: "POST", body: JSON.stringify({ price }) });
}

/** The sign-in link from the newest email to `email` in the local Mailpit inbox. */
async function magicLinkFor(email: string): Promise<string | null> {
  const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
  const { messages } = (await res.json()) as { messages?: { ID: string }[] };
  if (!messages?.length) return null;
  const message = (await (await fetch(`${MAILPIT}/api/v1/message/${messages[0].ID}`)).json()) as { HTML: string };
  return /href="([^"]+)"/.exec(message.HTML)?.[1]?.replaceAll("&amp;", "&") ?? null;
}

/** Sign in for real: request a magic link, read it from Mailpit, open it. */
export async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByRole("status")).toContainText(email);

  await expect.poll(() => magicLinkFor(email), { timeout: 15_000 }).not.toBeNull();
  await page.goto((await magicLinkFor(email))!);
  await expect(page.getByRole("heading", { name: "Your wishlists" })).toBeVisible();
}
