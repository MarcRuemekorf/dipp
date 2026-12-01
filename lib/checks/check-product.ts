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

  const price = result.product.price;
  const now = new Date().toISOString();
  const previous = toNumber(product.current_price);
  const changed = previous !== null && previous !== price;

  const { error: pointError } = await db
    .from("price_points")
    .insert({ product_id: product.id, price, checked_at: now });
  if (pointError) throw pointError;

  const { error: updateError } = await db
    .from("products")
    .update({
      current_price: price,
      last_checked_at: now,
      consecutive_failures: 0,
      ...(changed ? { previous_price: previous, price_changed_at: now } : {}),
    })
    .eq("id", product.id);
  if (updateError) throw updateError;

  const notifications = await evaluateAlertsFor(db, product.id, price);
  return { status: "checked", price, notifications };
}

async function markFailure(db: AdminClient, productId: string, failures: number) {
  await db
    .from("products")
    .update({ consecutive_failures: failures + 1, last_checked_at: new Date().toISOString() })
    .eq("id", productId);
}

async function evaluateAlertsFor(db: AdminClient, productId: string, price: number): Promise<number> {
  const { data: alerts, error } = await db
    .from("alerts")
    .select(
      "id, type, threshold, base_price, enabled, email, last_triggered_price, item:items!inner(id, added_price, product_id, product:products!inner(name, url), wishlist:wishlists!inner(user_id, name))",
    )
    .eq("item.product_id", productId);
  if (error) throw error;

  let created = 0;
  for (const alert of alerts) {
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
        productUrl: alert.item.product.url,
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
