"use server";

import { randomBytes } from "node:crypto";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/data";
import { toNumber } from "@/lib/money";
import { fetchProduct, FetchBlockedError } from "@/lib/pricing/fetch-product";
import { normalizeProductUrl, shopFromUrl } from "@/lib/pricing/normalize-url";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  addItemSchema,
  alertSchema,
  itemNoteSchema,
  notificationSettingsSchema,
  wishlistSchema,
} from "@/lib/validation";

export type ActionState = { ok?: boolean; error?: string; message?: string } | null;

const firstIssue = (error: z.ZodError) => error.issues[0]?.message ?? "Something doesn't look right";

/** Reuse a product's stored price if it was checked this recently. */
const FRESH_MS = 6 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export async function signIn(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ email: z.email("Enter a valid email address"), next: z.string().optional() }).safeParse({
    email: formData.get("email"),
    next: formData.get("next") || undefined,
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? (await headers()).get("origin") ?? "http://localhost:3100";
  const next = parsed.data.next?.startsWith("/") ? parsed.data.next : "/";
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: { emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) return { error: error.message };
  return { ok: true, message: `Check ${parsed.data.email} for a sign-in link.` };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

// ---------------------------------------------------------------------------
// Wishlists
// ---------------------------------------------------------------------------

export async function createWishlist(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await getCurrentUser();
  const parsed = wishlistSchema.safeParse({ name: formData.get("name") });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const supabase = await createClient();
  const { data, error } = await supabase.from("wishlists").insert({ name: parsed.data.name }).select("id").single();
  if (error) return { error: "Couldn't create the list. Try again." };
  redirect(`/lists/${data.id}`);
}

export async function deleteWishlist(formData: FormData) {
  await getCurrentUser();
  const id = z.uuid().parse(formData.get("wishlistId"));
  const supabase = await createClient();
  const { error } = await supabase.from("wishlists").delete().eq("id", id);
  if (error) throw error;
  redirect("/");
}

/**
 * Turn link sharing on (a fresh token) or off (no token, so the old link dies).
 * Returns the token so the share dialog can show the link right away.
 */
export async function setListSharing(wishlistId: string, shared: boolean) {
  await getCurrentUser();
  const id = z.uuid().parse(wishlistId);
  const supabase = await createClient();
  const token = shared ? randomBytes(10).toString("hex") : null;
  const { data, error } = await supabase
    .from("wishlists")
    .update({ share_token: token })
    .eq("id", id)
    .select("share_token")
    .single();
  if (error) throw error;
  refresh();
  return data.share_token;
}

// ---------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------

export async function addItem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await getCurrentUser();
  const parsed = addItemSchema.safeParse({ wishlistId: formData.get("wishlistId"), url: formData.get("url") });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const supabase = await createClient();
  // RLS returns nothing for someone else's list.
  const { data: list } = await supabase.from("wishlists").select("id").eq("id", parsed.data.wishlistId).maybeSingle();
  if (!list) return { error: "That list doesn't exist." };

  const url = normalizeProductUrl(parsed.data.url);
  const admin = createAdminClient();

  // Shared products: if someone already tracks this URL and it's fresh, reuse it.
  const { data: existing } = await admin
    .from("products")
    .select("id, current_price, last_checked_at")
    .eq("url", url)
    .maybeSingle();
  let productId = existing?.id;
  let price = toNumber(existing?.current_price);
  const isFresh = existing?.last_checked_at && Date.now() - Date.parse(existing.last_checked_at) < FRESH_MS;

  if (!existing || price === null || !isFresh) {
    let result;
    try {
      result = await fetchProduct(url);
    } catch (err) {
      if (err instanceof FetchBlockedError) return { error: "This shop doesn't allow automated price checks." };
      return { error: "We couldn't reach that page. Check the link and try again." };
    }
    if (!result) return { error: "We couldn't find a EUR price on that page." };

    const now = new Date().toISOString();
    const { data: product, error } = await admin
      .from("products")
      .upsert(
        {
          url,
          shop: shopFromUrl(url),
          name: result.product.name,
          image_url: result.product.imageUrl ?? null,
          current_price: result.product.price,
          last_checked_at: now,
          consecutive_failures: 0,
        },
        { onConflict: "url" },
      )
      .select("id")
      .single();
    if (error) throw error;
    productId = product.id;
    price = result.product.price;
    await admin.from("price_points").insert({ product_id: product.id, price, checked_at: now });
  }

  const { error: insertError } = await supabase
    .from("items")
    .insert({ wishlist_id: list.id, product_id: productId!, added_price: price! });
  if (insertError?.code === "23505") return { error: "That item is already on this list." };
  if (insertError) throw insertError;

  refresh();
  return { ok: true };
}

export async function removeItem(formData: FormData) {
  await getCurrentUser();
  const id = z.uuid().parse(formData.get("itemId"));
  const supabase = await createClient();
  const { data, error } = await supabase.from("items").delete().eq("id", id).select("wishlist_id").maybeSingle();
  if (error) throw error;
  redirect(data ? `/lists/${data.wishlist_id}` : "/");
}

export async function saveItemNote(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await getCurrentUser();
  const parsed = itemNoteSchema.safeParse({ itemId: formData.get("itemId"), note: formData.get("note") });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("items")
    .update({ note: parsed.data.note || null })
    .eq("id", parsed.data.itemId)
    .select("id")
    .maybeSingle();
  if (error) return { error: "Couldn't save the note. Try again." };
  if (!data) return { error: "That item doesn't exist." };

  refresh();
  return { ok: true, message: "Note saved" };
}

// ---------------------------------------------------------------------------
// Alerts & notifications
// ---------------------------------------------------------------------------

export async function saveAlert(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await getCurrentUser();
  const parsed = alertSchema.safeParse({
    itemId: formData.get("itemId"),
    type: formData.get("type"),
    threshold: formData.get("threshold"),
    enabled: formData.get("enabled") === "on",
    email: formData.get("email") === "on",
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const supabase = await createClient();
  const { data: item } = await supabase
    .from("items")
    .select("id, product:products!inner(current_price)")
    .eq("id", parsed.data.itemId)
    .maybeSingle();
  if (!item) return { error: "That item doesn't exist." };

  const { error } = await supabase.from("alerts").upsert(
    {
      item_id: item.id,
      type: parsed.data.type,
      threshold: parsed.data.threshold,
      base_price: toNumber(item.product.current_price) ?? 0,
      enabled: parsed.data.enabled,
      email: parsed.data.email,
      last_triggered_price: null, // a changed alert starts armed
    },
    { onConflict: "item_id" },
  );
  if (error) return { error: "Couldn't save the alert. Try again." };

  refresh();
  return { ok: true, message: "Alert saved" };
}

export async function markAllRead() {
  const user = await getCurrentUser();
  const supabase = await createClient();
  await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("read_at", null);
  refresh();
}

export async function updateNotificationSettings(settings: { emailAlerts: boolean; dailyDigest: boolean }) {
  const user = await getCurrentUser();
  const parsed = notificationSettingsSchema.parse(settings);
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ email_alerts: parsed.emailAlerts, daily_digest: parsed.dailyDigest })
    .eq("user_id", user.id);
  if (error) throw error;
  refresh();
}
