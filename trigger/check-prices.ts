import { logger, schedules, task } from "@trigger.dev/sdk";
import { checkProduct } from "@/lib/checks/check-product";
import { createAdminClient } from "@/lib/supabase/admin";

/** Products failing this many checks in a row are skipped until re-added. */
const MAX_CONSECUTIVE_FAILURES = 10;
const BATCH_SIZE = 500;

/**
 * One product per run, so each gets its own retries. Runs are keyed by shop
 * hostname with perKey: 1, so a shop never sees two of our requests at once.
 */
export const checkProductTask = task({
  id: "check-product",
  concurrency: { perKey: 1 },
  retry: { maxAttempts: 3 },
  run: async (payload: { productId: string }) => {
    const outcome = await checkProduct(createAdminClient(), payload.productId);
    logger.info("Checked product", { productId: payload.productId, ...outcome });
    return outcome;
  },
});

export const checkPrices = schedules.task({
  id: "check-prices",
  cron: "0 */6 * * *",
  run: async (payload) => {
    const db = createAdminClient();
    const staleBefore = new Date(payload.timestamp.getTime() - 5 * 60 * 60 * 1000).toISOString();

    // Only products someone still tracks (inner join on items), oldest first.
    const { data: products, error } = await db
      .from("products")
      .select("id, url, items!inner(id)")
      .or(`last_checked_at.is.null,last_checked_at.lt.${staleBefore}`)
      .lt("consecutive_failures", MAX_CONSECUTIVE_FAILURES)
      .order("last_checked_at", { ascending: true, nullsFirst: true });
    if (error) throw error;

    const slot = payload.timestamp.toISOString();
    for (let i = 0; i < products.length; i += BATCH_SIZE) {
      await checkProductTask.batchTrigger(
        products.slice(i, i + BATCH_SIZE).map((product) => ({
          payload: { productId: product.id },
          options: {
            concurrencyKey: new URL(product.url).hostname,
            idempotencyKey: `check-${product.id}-${slot}`,
          },
        })),
      );
    }

    logger.info("Queued price checks", { count: products.length });
    return { queued: products.length };
  },
});
