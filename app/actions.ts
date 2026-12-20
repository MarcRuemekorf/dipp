"use server";

import { randomBytes } from "node:crypto";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { evaluateItemAlerts } from "@/lib/checks/check-product";
import { getCurrentUser, searchItems } from "@/lib/data";
import { formatPrice, toNumber } from "@/lib/money";
import { fetchProduct, FetchBlockedError } from "@/lib/pricing/fetch-product";
import { normalizeProductUrl, shopFromUrl } from "@/lib/pricing/normalize-url";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  addItemSchema,
  addShopSchema,
  alertSchema,
  itemNoteSchema,
  itemSnapshotSchema,
  type ItemSnapshot,
  notificationSettingsSchema,
  profileSchema,
  shopIdsSchema,
  wishlistSchema,
} from "@/lib/validation";

/**
 * What a form action reports back. `error` is the line to show; forms that
 * explain errors in a titled box (adding an item) also get `errorTitle`.
 */
export type ActionState = { ok?: boolean; error?: string; errorTitle?: string; message?: string } | null;

const firstIssue = (error: z.ZodError) => error.issues[0]?.message ?? "Something doesn't look right";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** The position after a list's last item: new and moved items go to the end. */
async function nextPosition(supabase: Supabase, wishlistId: string) {
  const { data } = await supabase
    .from("items")
    .select("position")
    .eq("wishlist_id", wishlistId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data?.position ?? -1) + 1;
}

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

export async function renameWishlist(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await getCurrentUser();
  const id = z.uuid().safeParse(formData.get("wishlistId"));
  const parsed = wishlistSchema.safeParse({ name: formData.get("name") });
  if (!id.success) return { error: "That list doesn't exist." };
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wishlists")
    .update({ name: parsed.data.name })
    .eq("id", id.data)
    .select("id")
    .maybeSingle();
  if (error) return { error: "Couldn't rename the list. Try again." };
  if (!data) return { error: "That list doesn't exist." };

  refresh();
  return { ok: true, message: "List renamed" };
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

type ResolvedProduct = {
  id: string;
  name: string;
  shop: string;
  price: number;
  imageUrl: string | null;
  gtin: string | null;
};

/**
 * The product behind a link: reused when someone already tracks it and its
 * price is fresh, otherwise fetched from the shop now. Errors explain what to do.
 */
async function resolveProduct(rawUrl: string): Promise<{ product: ResolvedProduct } | { error: ActionState }> {
  const url = normalizeProductUrl(rawUrl);
  const admin = createAdminClient();

  // Shared products: if someone already tracks this URL and it's fresh, reuse it.
  const { data: existing } = await admin
    .from("products")
    .select("id, name, shop, image_url, gtin, current_price, last_checked_at")
    .eq("url", url)
    .maybeSingle();
  const storedPrice = toNumber(existing?.current_price);
  const isFresh = existing?.last_checked_at && Date.now() - Date.parse(existing.last_checked_at) < FRESH_MS;
  if (existing && storedPrice !== null && isFresh) {
    return {
      product: {
        id: existing.id,
        name: existing.name,
        shop: existing.shop,
        price: storedPrice,
        imageUrl: existing.image_url,
        gtin: existing.gtin,
      },
    };
  }

  let result;
  try {
    result = await fetchProduct(url);
  } catch (err) {
    if (err instanceof FetchBlockedError) {
      return {
        error: {
          errorTitle: "This shop doesn't allow price checks",
          error: "We can't read prices from this site. Try the same product at another shop.",
        },
      };
    }
    return {
      error: {
        errorTitle: "We couldn't open this page",
        error: "We couldn't reach that page. Check the link and try again.",
      },
    };
  }
  if (!result) {
    return {
      error: {
        errorTitle: "We couldn't find a price on this page",
        error: "This looks like a category or search page. Open the product itself and paste that link.",
      },
    };
  }

  const now = new Date().toISOString();
  const shop = shopFromUrl(url);
  const { name, imageUrl, price, gtin, brand, mpn, inStock } = result.product;
  const { data: product, error } = await admin
    .from("products")
    .upsert(
      {
        url,
        shop,
        name,
        image_url: imageUrl ?? null,
        current_price: price,
        last_checked_at: now,
        consecutive_failures: 0,
        in_stock: inStock ?? null,
        // Keep a barcode we already know when the page leaves it out this time.
        ...(gtin ? { gtin } : {}),
        ...(brand ? { brand } : {}),
        ...(mpn ? { mpn } : {}),
      },
      { onConflict: "url" },
    )
    .select("id, gtin")
    .single();
  if (error) throw error;
  if (inStock !== false) {
    await admin.from("price_points").insert({ product_id: product.id, price, checked_at: now });
  }
  return { product: { id: product.id, name, shop, price, imageUrl: imageUrl ?? null, gtin: product.gtin } };
}

/** Put a resolved product at the end of a list. */
async function insertItem(supabase: Supabase, wishlistId: string, product: ResolvedProduct): Promise<ActionState> {
  const { error } = await supabase.from("items").insert({
    wishlist_id: wishlistId,
    product_id: product.id,
    added_price: product.price,
    position: await nextPosition(supabase, wishlistId),
  });
  if (error?.code === "23505") {
    return {
      errorTitle: "Already on this list",
      error: `${product.name} from ${product.shop} is already here. Paste a different link, or open the item to see its price.`,
    };
  }
  if (error) throw error;

  refresh();
  return { ok: true, message: `${product.name} added. We'll check its price every few hours.` };
}

export async function addItem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await getCurrentUser();
  const parsed = addItemSchema.safeParse({ wishlistId: formData.get("wishlistId"), url: formData.get("url") });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const supabase = await createClient();
  // RLS returns nothing for someone else's list.
  const { data: list } = await supabase.from("wishlists").select("id").eq("id", parsed.data.wishlistId).maybeSingle();
  if (!list) return { error: "That list doesn't exist." };

  const resolved = await resolveProduct(parsed.data.url);
  if ("error" in resolved) return resolved.error;
  return insertItem(supabase, list.id, resolved.product);
}

/** The empty overview's shortcut: one link starts a list called "My wishlist". */
export async function addFirstItem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await getCurrentUser();
  const parsed = addItemSchema.shape.url.safeParse(formData.get("url"));
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  // Check the link before creating the list, so a bad link leaves nothing behind.
  const resolved = await resolveProduct(parsed.data);
  if ("error" in resolved) return resolved.error;

  const supabase = await createClient();
  const { data: list, error } = await supabase.from("wishlists").insert({ name: "My wishlist" }).select("id").single();
  if (error) return { error: "Couldn't create the list. Try again." };
  return insertItem(supabase, list.id, resolved.product);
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

/** Save "My order": the list's item ids, most wanted first. */
export async function reorderItems(wishlistId: string, itemIds: string[]) {
  await getCurrentUser();
  const parsed = z.object({ wishlistId: z.uuid(), itemIds: z.array(z.uuid()).max(500) }).parse({ wishlistId, itemIds });
  const supabase = await createClient();
  const { error } = await supabase.rpc("reorder_items", {
    p_wishlist_id: parsed.wishlistId,
    p_item_ids: parsed.itemIds,
  });
  if (error) throw error;
  refresh();
}

const SNAPSHOT_FIELDS =
  "id, wishlist_id, product_id, added_price, added_at, note, position, alert:alerts(type, threshold, base_price, enabled, email, last_triggered_price), offers:item_offers(product_id, kind, created_at)";

type MoveResult = { ok: true; snapshots: ItemSnapshot[] } | { ok: false; error: string };

/** Rows as they are now, so the caller can undo what comes next. RLS limits this to the user's own items. */
async function snapshotItems(supabase: Supabase, itemIds: string[]) {
  const { data, error } = await supabase.from("items").select(SNAPSHOT_FIELDS).in("id", itemIds);
  if (error) throw error;
  return data as unknown as ItemSnapshot[];
}

/** Move items to the end of another list. Returns snapshots for undo. */
export async function moveItems(itemIds: string[], toWishlistId: string): Promise<MoveResult> {
  await getCurrentUser();
  const parsed = z.object({ itemIds: z.array(z.uuid()).min(1).max(500), to: z.uuid() }).parse({
    itemIds,
    to: toWishlistId,
  });
  const supabase = await createClient();
  const snapshots = await snapshotItems(supabase, parsed.itemIds);
  // Keep their relative order, after whatever the target list already has.
  const ordered = [...snapshots].sort((a, b) => a.position - b.position);
  const start = await nextPosition(supabase, parsed.to);
  for (const [i, item] of ordered.entries()) {
    const { error } = await supabase
      .from("items")
      .update({ wishlist_id: parsed.to, position: start + i })
      .eq("id", item.id);
    if (error?.code === "23505") {
      if (item !== ordered[0]) await restoreItems(ordered.slice(0, ordered.indexOf(item)));
      return { ok: false, error: "That list already has one of these items." };
    }
    if (error) throw error;
  }
  refresh();
  return { ok: true, snapshots };
}

/**
 * Remove items from their list. Returns snapshots for undo. `stay` skips the
 * refresh, for the item's own page: it keeps showing until the user leaves.
 */
export async function removeItems(itemIds: string[], { stay = false }: { stay?: boolean } = {}): Promise<MoveResult> {
  await getCurrentUser();
  const ids = z.array(z.uuid()).min(1).max(500).parse(itemIds);
  const supabase = await createClient();
  const snapshots = await snapshotItems(supabase, ids);
  const { error } = await supabase.from("items").delete().in("id", ids);
  if (error) throw error;
  if (!stay) refresh();
  return { ok: true, snapshots };
}

/**
 * Undo a move or remove: put items back exactly as snapshotted, alerts and
 * confirmed or hidden shops too.
 * Notifications an item had before removal are gone (they cascade).
 */
export async function restoreItems(snapshots: ItemSnapshot[]) {
  await getCurrentUser();
  const rows = z.array(itemSnapshotSchema).min(1).max(500).parse(snapshots);
  const supabase = await createClient();
  const { error } = await supabase.from("items").upsert(
    rows.map((r) => ({
      id: r.id,
      wishlist_id: r.wishlist_id,
      product_id: r.product_id,
      added_price: r.added_price,
      added_at: r.added_at,
      note: r.note,
      position: r.position,
    })),
    { onConflict: "id" },
  );
  if (error) throw error;

  const alerts = rows.flatMap((r) => (r.alert ? [{ ...r.alert, item_id: r.id }] : []));
  if (alerts.length > 0) {
    const { error: alertError } = await supabase.from("alerts").upsert(alerts, { onConflict: "item_id" });
    if (alertError) throw alertError;
  }

  const offers = rows.flatMap((r) => r.offers.map((offer) => ({ ...offer, item_id: r.id })));
  if (offers.length > 0) {
    const { error: offerError } = await supabase
      .from("item_offers")
      .upsert(offers, { onConflict: "item_id,product_id" });
    if (offerError) throw offerError;
  }
  refresh();
}

// ---------------------------------------------------------------------------
// Shops per item
// ---------------------------------------------------------------------------

export type ShopPreview = { productId: string; name: string; shop: string; price: number; imageUrl: string | null };

export type AddShopState =
  | { status: "added"; message: string }
  /** No barcode to match on: on the page ("page") or on the item's shops ("item"). */
  | { status: "confirm"; preview: ShopPreview; missing: "page" | "item" }
  | { status: "mismatch"; preview: ShopPreview }
  | { status: "error"; error: string; errorTitle?: string }
  | null;

const toPreview = (product: ResolvedProduct): ShopPreview => ({
  productId: product.id,
  name: product.name,
  shop: product.shop,
  price: product.price,
  imageUrl: product.imageUrl,
});

/**
 * A shop came or went, so the item's lowest price may have moved: evaluate
 * its alert now, exactly as a check would, instead of at the next check.
 * The shop change stands if this fails; the next check evaluates it again.
 */
async function reevaluateAlert(itemId: string) {
  try {
    await evaluateItemAlerts(createAdminClient(), [itemId]);
  } catch (err) {
    console.error("Evaluating the alert after a shop change failed", err);
  }
}

/**
 * "Add another shop": read the page, then match it on barcode. A matching
 * barcode links the shop for everyone; without one the user confirms it.
 */
export async function addShop(_prev: AddShopState, formData: FormData): Promise<AddShopState> {
  await getCurrentUser();
  const parsed = addShopSchema.safeParse({ itemId: formData.get("itemId"), url: formData.get("url") });
  if (!parsed.success) return { status: "error", error: firstIssue(parsed.error) };
  const { itemId, url } = parsed.data;

  const supabase = await createClient();
  // The set before this link, so a barcode stored just now doesn't count as "already listed".
  const { data: links, error: linksError } = await supabase
    .from("item_shops")
    .select("product_id")
    .eq("item_id", itemId);
  if (linksError) throw linksError;
  if (links.length === 0) return { status: "error", error: "That item doesn't exist." };
  const listed = new Set(links.map((link) => link.product_id!));

  const resolved = await resolveProduct(url);
  if ("error" in resolved)
    return { status: "error", error: resolved.error!.error!, errorTitle: resolved.error!.errorTitle };
  const product = resolved.product;
  if (listed.has(product.id)) {
    return {
      status: "error",
      errorTitle: "This shop is already listed",
      error: `${product.shop} is already one of this item's shops. Paste a link to another shop.`,
    };
  }

  const { data: setProducts, error: setError } = await supabase
    .from("products")
    .select("gtin")
    .in("id", [...listed]);
  if (setError) throw setError;
  const barcodes = new Set(setProducts.map((p) => p.gtin).filter((gtin): gtin is string => gtin !== null));

  if (product.gtin && barcodes.has(product.gtin)) {
    // The barcode puts it in the set already, unless this user hid it before.
    const { error } = await supabase.from("item_offers").delete().eq("item_id", itemId).eq("product_id", product.id);
    if (error) throw error;
    await reevaluateAlert(itemId);
    refresh();
    return {
      status: "added",
      message: `${product.shop} added: its barcode matches. Everyone tracking this product can see it now.`,
    };
  }
  if (product.gtin && barcodes.size > 0) return { status: "mismatch", preview: toPreview(product) };
  return { status: "confirm", preview: toPreview(product), missing: product.gtin ? "item" : "page" };
}

/** "Yes, same product": link a shop without a matching barcode, for this user only. */
export async function confirmShop(itemId: string, productId: string): Promise<ActionState> {
  await getCurrentUser();
  const ids = shopIdsSchema.parse({ itemId, productId });
  const supabase = await createClient();
  const { error } = await supabase
    .from("item_offers")
    .upsert(
      { item_id: ids.itemId, product_id: ids.productId, kind: "confirmed" },
      { onConflict: "item_id,product_id" },
    );
  if (error) return { error: "We couldn't add that shop. Try again." };
  // Read after linking: until then RLS keeps the product out of reach.
  const { data: product } = await supabase.from("products").select("shop").eq("id", ids.productId).maybeSingle();
  await reevaluateAlert(ids.itemId);
  refresh();
  return { ok: true, message: `${product?.shop ?? "The shop"} added. Its price now counts for your alert.` };
}

export type RemovedShop = { itemId: string; productId: string; was: "confirmed" | "listed" };

/**
 * Take a shop out of this user's item: a confirmed shop is unlinked, a shared
 * one (or the item's own) is hidden for this user only.
 */
export async function removeShop(
  itemId: string,
  productId: string,
): Promise<{ ok: true; removed: RemovedShop } | { ok: false; error: string }> {
  await getCurrentUser();
  const ids = shopIdsSchema.parse({ itemId, productId });
  const supabase = await createClient();
  const { data: links, error: linksError } = await supabase
    .from("item_shops")
    .select("product_id, source")
    .eq("item_id", ids.itemId);
  if (linksError) throw linksError;
  const link = links.find((l) => l.product_id === ids.productId);
  if (!link) return { ok: false, error: "That shop isn't on this item." };
  if (links.length < 2) return { ok: false, error: "An item needs at least one shop." };

  const { error } =
    link.source === "confirmed"
      ? await supabase.from("item_offers").delete().eq("item_id", ids.itemId).eq("product_id", ids.productId)
      : await supabase.from("item_offers").insert({ item_id: ids.itemId, product_id: ids.productId, kind: "hidden" });
  if (error) throw error;
  await reevaluateAlert(ids.itemId);
  refresh();
  return { ok: true, removed: { ...ids, was: link.source === "confirmed" ? "confirmed" : "listed" } };
}

/** Undo for removeShop. */
export async function restoreShop(removed: RemovedShop): Promise<ActionState> {
  await getCurrentUser();
  const ids = shopIdsSchema.parse(removed);
  const supabase = await createClient();
  // RLS would quietly delete nothing on someone else's item; check first, since
  // the alert evaluation below runs with the service role.
  const { data: item } = await supabase.from("items").select("id").eq("id", ids.itemId).maybeSingle();
  if (!item) return { error: "That item doesn't exist." };
  const { error } =
    removed.was === "confirmed"
      ? await supabase.from("item_offers").insert({ item_id: ids.itemId, product_id: ids.productId, kind: "confirmed" })
      : await supabase
          .from("item_offers")
          .delete()
          .eq("item_id", ids.itemId)
          .eq("product_id", ids.productId)
          .eq("kind", "hidden");
  if (error) throw error;
  await reevaluateAlert(ids.itemId);
  refresh();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

export type SearchSuggestion = { id: string; name: string; listName: string; price: string };

/** The header's live results: the first few matches, ready to show. */
export async function suggestItems(q: string): Promise<SearchSuggestion[]> {
  const query = z.string().trim().max(100).parse(q);
  if (!query) return [];
  const items = await searchItems(query);
  return items.slice(0, 5).map((i) => ({ id: i.id, name: i.name, listName: i.listName, price: formatPrice(i.price) }));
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
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const supabase = await createClient();
  const [{ data: item }, { data: best }] = await Promise.all([
    supabase
      .from("items")
      .select("id, product:products!items_product_id_fkey!inner(current_price)")
      .eq("id", parsed.data.itemId)
      .maybeSingle(),
    // Percent alerts count down from today's lowest price across the item's shops.
    supabase.from("item_best").select("price").eq("item_id", parsed.data.itemId).maybeSingle(),
  ]);
  if (!item) return { error: "That item doesn't exist." };

  const { error } = await supabase.from("alerts").upsert(
    {
      item_id: item.id,
      type: parsed.data.type,
      threshold: parsed.data.threshold,
      base_price: toNumber(best?.price ?? item.product.current_price) ?? 0,
      enabled: parsed.data.enabled,
      // Whether alert emails go out is the profile's "Price alert emails" setting.
      email: true,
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

export async function updateProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  const parsed = profileSchema.safeParse({ name: formData.get("name") ?? "" });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ display_name: parsed.data.name }).eq("user_id", user.id);
  if (error) return { error: "Couldn't save your changes. Try again." };

  refresh();
  return { ok: true, message: "Changes saved" };
}

/**
 * Delete the auth user; everything they own (profile, lists, items, alerts,
 * notifications) goes with it through foreign keys, so shared links stop working.
 * Products and their price history are shared with other users and stay.
 */
export async function deleteAccount() {
  const user = await getCurrentUser();
  const { error } = await createAdminClient().auth.admin.deleteUser(user.id);
  if (error) throw error;

  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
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
