import { logger, schedules } from "@trigger.dev/sdk";
import { sendDigestEmail } from "@/lib/email";
import { toNumber } from "@/lib/money";
import { multiShopItemIds } from "@/lib/shops";
import { createAdminClient } from "@/lib/supabase/admin";

export const dailyDigest = schedules.task({
  id: "daily-digest",
  cron: { pattern: "0 9 * * *", timezone: "Europe/Amsterdam" },
  run: async (payload) => {
    const db = createAdminClient();
    const dayAgo = new Date(payload.timestamp.getTime() - 24 * 60 * 60 * 1000).toISOString();

    const { data: profiles, error } = await db
      .from("profiles")
      .select("user_id, last_digest_at")
      .eq("daily_digest", true);
    if (error) throw error;

    let sent = 0;
    for (const profile of profiles) {
      const since = profile.last_digest_at && profile.last_digest_at > dayAgo ? profile.last_digest_at : dayAgo;
      const { data: rows, error: rowsError } = await db
        .from("notifications")
        .select(
          "kind, price, pct, shop:products!notifications_product_id_fkey(shop), item:items!inner(id, product:products!items_product_id_fkey!inner(name), wishlist:wishlists!inner(name))",
        )
        .eq("user_id", profile.user_id)
        .gt("created_at", since)
        .order("created_at", { ascending: false });
      if (rowsError) throw rowsError;
      const multiShop = await multiShopItemIds(
        db,
        rows.map((row) => row.item.id),
      );

      const delivered = await sendDigestEmail(
        db,
        profile.user_id,
        rows.map((row) => ({
          productName: row.item.product.name,
          listName: row.item.wishlist.name,
          kind: row.kind,
          shop: multiShop.has(row.item.id) ? row.shop?.shop : undefined,
          price: toNumber(row.price)!,
          pct: toNumber(row.pct)!,
        })),
      );
      if (delivered) sent++;
      await db
        .from("profiles")
        .update({ last_digest_at: payload.timestamp.toISOString() })
        .eq("user_id", profile.user_id);
    }

    logger.info("Daily digest done", { users: profiles.length, sent });
    return { users: profiles.length, sent };
  },
});
