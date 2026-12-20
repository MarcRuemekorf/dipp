import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Items with 2 or more shops, whose alerts name the shop ("… at Stride Sports").
 * Single-shop items read as they always have.
 */
export async function multiShopItemIds(db: SupabaseClient<Database>, itemIds: string[]): Promise<Set<string>> {
  if (itemIds.length === 0) return new Set();
  const { data, error } = await db.from("item_best").select("item_id, shop_count").in("item_id", itemIds);
  if (error) throw error;
  return new Set(data.filter((row) => (row.shop_count ?? 0) > 1).map((row) => row.item_id!));
}
