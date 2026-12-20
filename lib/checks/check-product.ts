import { evaluateAlert } from "@/lib/alerts/evaluate";
import { sendAlertEmail } from "@/lib/email";
import { toNumber } from "@/lib/money";
import { fetchProduct, FetchBlockedError } from "@/lib/pricing/fetch-product";
import type { AdminClient } from "@/lib/supabase/admin";

export type CheckOutcome =
  { status: "checked"; price: number; notifications: number } | { status: "no-price" | "blocked" };

/**
 * Check one product's price and fan out to everyone tracking it.
 * Throws on transient failures so the job runner can retry.
 */
export async function checkProduct(db: AdminClient, productId: string): Promise<CheckOutcome> {
  const { data: product, error } = await db
    .from("products")
    .select("id, url, current_price, consecutive_failures")
    .eq("id", productId)
    .single();
  if (error) throw error;

  let result;
  try {
    result = await fetchProduct(product.url);
  } catch (err) {
    if (!(err instanceof FetchBlockedError)) throw err;
    await markFailure(db, product.id, product.consecutive_failures);
    return { status: "blocked" };
  }
  if (!result) {
    await markFailure(db, product.id, product.consecutive_failures);
    return { status: "no-price" };
  }

  const { price, gtin, brand, mpn, inStock } = result.product;
  const now = new Date().toISOString();
  const previous = toNumber(product.current_price);
  const changed = previous !== null && previous !== price;

  // An out-of-stock price can't be bought, so it stays out of the history.
  if (inStock !== false) {
    const { error: pointError } = await db
      .from("price_points")
      .insert({ product_id: product.id, price, checked_at: now });
    if (pointError) throw pointError;
  }

  const { error: updateError } = await db
    .from("products")
    .update({
      current_price: price,
      last_checked_at: now,
      consecutive_failures: 0,
      in_stock: inStock ?? null,
      // Keep what we knew when a page briefly leaves these out.
      ...(gtin ? { gtin } : {}),
      ...(brand ? { brand } : {}),
      ...(mpn ? { mpn } : {}),
      ...(changed ? { previous_price: previous, price_changed_at: now } : {}),
    })
    .eq("id", product.id);
  if (updateError) throw updateError;

  const notifications = await evaluateAlertsFor(db, product.id);
  return { status: "checked", price, notifications };
}

async function markFailure(db: AdminClient, productId: string, failures: number) {
  await db
    .from("products")
    .update({ consecutive_failures: failures + 1, last_checked_at: new Date().toISOString() })
    .eq("id", productId);
}

/** Re-evaluate the alert of every item whose shops include this product. */
async function evaluateAlertsFor(db: AdminClient, productId: string): Promise<number> {
  const { data: links, error: linkError } = await db.from("item_shops").select("item_id").eq("product_id", productId);
  if (linkError) throw linkError;
  return evaluateItemAlerts(db, [...new Set(links.map((link) => link.item_id!))]);
}

/**
 * Evaluate these items' alerts against each item's lowest counted price,
 * which may be any of its shops'. Runs after a check, and right away when an
 * item's shops change. Returns how many notifications it created.
 */
export async function evaluateItemAlerts(db: AdminClient, itemIds: string[]): Promise<number> {
  if (itemIds.length === 0) return 0;

  const [{ data: bests, error: bestError }, { data: alerts, error }] = await Promise.all([
    db.from("item_best").select("item_id, product_id, shop, url, price, counted, shop_count").in("item_id", itemIds),
    db
      .from("alerts")
      .select(
        "id, type, threshold, base_price, enabled, email, last_triggered_price, item:items!inner(id, added_price, product:products!items_product_id_fkey!inner(name), wishlist:wishlists!inner(user_id, name))",
      )
      .in("item_id", itemIds),
  ]);
  if (bestError) throw bestError;
  if (error) throw error;
  const bestByItem = new Map(bests.map((best) => [best.item_id!, best]));

  let created = 0;
  for (const alert of alerts) {
    const best = bestByItem.get(alert.item.id);
    const price = toNumber(best?.price ?? null);
    // No shop with a current price: nothing to compare, and nothing to re-arm on.
    if (!best?.counted || price === null) continue;

    const addedPrice = toNumber(alert.item.added_price) ?? price;
    const outcome = evaluateAlert(
      {
        type: alert.type,
        threshold: toNumber(alert.threshold)!,
        basePrice: toNumber(alert.base_price)!,
        enabled: alert.enabled,
        lastTriggeredPrice: toNumber(alert.last_triggered_price),
      },
      price,
      addedPrice,
    );

    if (outcome.lastTriggeredPrice !== toNumber(alert.last_triggered_price)) {
      await db.from("alerts").update({ last_triggered_price: outcome.lastTriggeredPrice }).eq("id", alert.id);
    }
    if (!outcome.fire) continue;

    const { data: notification, error: insertError } = await db
      .from("notifications")
      .insert({
        user_id: alert.item.wishlist.user_id,
        item_id: alert.item.id,
        product_id: best.product_id,
        kind: outcome.kind,
        price,
        pct: outcome.pct,
      })
      .select("id")
      .single();
    if (insertError) throw insertError;
    created++;

    if (alert.email) {
      const sent = await sendAlertEmail(db, {
        userId: alert.item.wishlist.user_id,
        itemId: alert.item.id,
        productName: alert.item.product.name,
        // Named only when there's a choice of shops, so single-shop alerts read as before.
        shop: (best.shop_count ?? 1) > 1 ? (best.shop ?? undefined) : undefined,
        shopUrl: best.url!,
        listName: alert.item.wishlist.name,
        kind: outcome.kind,
        price,
        addedPrice,
        pct: outcome.pct,
      });
      if (sent) {
        await db.from("notifications").update({ emailed_at: new Date().toISOString() }).eq("id", notification.id);
      }
    }
  }
  return created;
}
