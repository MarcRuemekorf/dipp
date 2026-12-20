import { render } from "@react-email/components";
import { Resend } from "resend";
import DailyDigestEmail, { type DigestEntry } from "@/emails/daily-digest";
import PriceAlertEmail, { alertSentence } from "@/emails/price-alert";
import type { AdminClient } from "@/lib/supabase/admin";

const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3100";

/** Send via Resend, or log locally when no API key is configured. */
async function deliver(to: string, subject: string, element: React.ReactElement): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.info(`[email] (not sent, RESEND_API_KEY unset) to=${to} subject="${subject}"`);
    console.debug(await render(element, { plainText: true }));
    return false;
  }
  const { error } = await new Resend(apiKey).emails.send({
    from: process.env.EMAIL_FROM ?? "Dipp <alerts@example.com>",
    to,
    subject,
    react: element,
  });
  if (error) throw new Error(`Resend: ${error.message}`);
  return true;
}

async function recipient(db: AdminClient, userId: string) {
  const [{ data: profile }, { data: user }] = await Promise.all([
    db.from("profiles").select("email_alerts, daily_digest").eq("user_id", userId).single(),
    db.auth.admin.getUserById(userId),
  ]);
  return { email: user.user?.email ?? null, profile };
}

export type AlertEmailInput = {
  userId: string;
  itemId: string;
  productName: string;
  /** The shop with the price; set only when the item has 2 or more shops. */
  shop?: string;
  shopUrl: string;
  listName: string;
  kind: "target" | "drop";
  price: number;
  addedPrice: number;
  pct: number;
};

/**
 * Per-alert email. Returns true if it was sent. Users who chose the daily
 * digest only (email alerts off) get it at 09:00 instead.
 */
export async function sendAlertEmail(db: AdminClient, input: AlertEmailInput): Promise<boolean> {
  const { email, profile } = await recipient(db, input.userId);
  if (!email || !profile?.email_alerts) return false;

  return deliver(
    email,
    `${input.productName} ${alertSentence(input)}`,
    <PriceAlertEmail {...input} itemUrl={`${siteUrl()}/items/${input.itemId}`} />,
  );
}

export async function sendDigestEmail(db: AdminClient, userId: string, entries: DigestEntry[]): Promise<boolean> {
  const { email } = await recipient(db, userId);
  if (!email || entries.length === 0) return false;
  return deliver(
    email,
    entries.length === 1 ? "1 price change on your wishlists" : `${entries.length} price changes on your wishlists`,
    <DailyDigestEmail entries={entries} alertsUrl={`${siteUrl()}/alerts`} />,
  );
}
