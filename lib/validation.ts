import { z } from "zod";

export const wishlistSchema = z.object({
  name: z.string().trim().min(1, "Give your list a name").max(80),
});

export const addItemSchema = z.object({
  wishlistId: z.uuid(),
  url: z.url({ protocol: /^https?$/, error: "Paste a link that starts with http(s)://" }).trim(),
});

export const addShopSchema = z.object({
  itemId: z.uuid(),
  url: addItemSchema.shape.url,
});

export const shopIdsSchema = z.object({ itemId: z.uuid(), productId: z.uuid() });

export const itemNoteSchema = z.object({
  itemId: z.uuid(),
  note: z.string().trim().max(280, "Keep the note under 280 characters"),
});

/** An item as it was before a move or remove, so it can be put back. */
export const itemSnapshotSchema = z.object({
  id: z.uuid(),
  wishlist_id: z.uuid(),
  product_id: z.uuid(),
  added_price: z.coerce.number().nonnegative(),
  added_at: z.string(),
  note: z.string().max(280).nullable(),
  position: z.number().int().nonnegative(),
  alert: z
    .object({
      type: z.enum(["target", "percent"]),
      threshold: z.coerce.number().positive(),
      base_price: z.coerce.number().nonnegative(),
      enabled: z.boolean(),
      email: z.boolean(),
      last_triggered_price: z.coerce.number().nullable(),
    })
    .nullable(),
  /** Confirmed and hidden shops; they cascade with the item, so undo puts them back. */
  offers: z
    .array(
      z.object({
        product_id: z.uuid(),
        kind: z.enum(["confirmed", "hidden"]),
        created_at: z.string(),
      }),
    )
    .max(100)
    .default([]),
});

export type ItemSnapshot = z.infer<typeof itemSnapshotSchema>;

export const PERCENT_PRESETS = [5, 10, 15, 20] as const;

export const alertSchema = z.discriminatedUnion("type", [
  z.object({
    itemId: z.uuid(),
    type: z.literal("target"),
    threshold: z.coerce.number().positive("Enter a price above €0").max(1_000_000),
    enabled: z.coerce.boolean(),
  }),
  z.object({
    itemId: z.uuid(),
    type: z.literal("percent"),
    threshold: z.coerce.number().min(1, "At least 1%").max(99, "At most 99%"),
    enabled: z.coerce.boolean(),
  }),
]);

/** An empty name clears it; shared lists then just say "Shared wishlist". */
export const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .max(50, "Keep your name under 50 characters")
    .transform((name) => name || null),
});

export const notificationSettingsSchema = z.object({
  emailAlerts: z.boolean(),
  dailyDigest: z.boolean(),
});

/** What a scraper must produce before we trust it. */
export const scrapedProductSchema = z.object({
  name: z.string().trim().min(1).max(300),
  price: z.number().nonnegative().max(1_000_000),
  currency: z.literal("EUR", { error: "Only EUR prices are supported" }),
  imageUrl: z.url().optional(),
  /** Normalised by lib/pricing/gtin.ts: 13 or 14 digits. */
  gtin: z
    .string()
    .regex(/^\d{13,14}$/)
    .optional(),
  brand: z.string().trim().min(1).max(200).optional(),
  mpn: z.string().trim().min(1).max(100).optional(),
  /** Undefined when the page doesn't say; only an explicit "out" stops a price from counting. */
  inStock: z.boolean().optional(),
});

export type ScrapedProduct = z.infer<typeof scrapedProductSchema>;
export type AlertInput = z.infer<typeof alertSchema>;
