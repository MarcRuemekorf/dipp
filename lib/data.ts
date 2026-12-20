import "server-only";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { alertTriggerPrice } from "@/lib/alerts/evaluate";
import { lowestSeries, pointsSinceJoined, type ShopPoint } from "@/lib/history";
import { formatPercent, formatPrice, percentChange, toNumber } from "@/lib/money";
import { SHARE_TOKEN_PATTERN } from "@/lib/share";
import { multiShopItemIds } from "@/lib/shops";
import { createClient } from "@/lib/supabase/server";

const DAY_MS = 24 * 60 * 60 * 1000;

/** The signed-in user, read once per request. Redirects when signed out. */
export const getCurrentUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  return { id: data.claims.sub, email: (data.claims.email as string | undefined) ?? "" };
});

const ITEM_FIELDS =
  "id, added_price, added_at, note, position, product:products!items_product_id_fkey!inner(id, url, shop, name, image_url, current_price, last_checked_at), alert:alerts(id, type, threshold, base_price, enabled, email)";

type ItemRow = {
  id: string;
  added_price: number | string;
  added_at: string;
  note: string | null;
  position: number;
  product: {
    id: string;
    url: string;
    shop: string;
    name: string;
    image_url: string | null;
    current_price: number | string | null;
    last_checked_at: string | null;
  };
  alert: {
    id: string;
    type: "target" | "percent";
    threshold: number | string;
    base_price: number | string;
    enabled: boolean;
    email: boolean;
  } | null;
};

/** An item's lowest counted shop (or its last known one), from the item_best view. */
type BestRow = {
  item_id: string | null;
  product_id: string | null;
  shop: string | null;
  url: string | null;
  price: number | string | null;
  last_checked_at: string | null;
  counted: boolean | null;
  shop_count: number | null;
  counted_count: number | null;
};

type Supabase = Awaited<ReturnType<typeof createClient>>;

async function bestByItem(supabase: Supabase, itemIds: string[]): Promise<Map<string, BestRow>> {
  if (itemIds.length === 0) return new Map();
  const { data, error } = await supabase
    .from("item_best")
    .select("item_id, product_id, shop, url, price, last_checked_at, counted, shop_count, counted_count")
    .in("item_id", itemIds);
  if (error) throw error;
  return new Map(data.map((best) => [best.item_id!, best]));
}

/** Item rows with their lowest counted price and its shop, the way every page shows them. */
async function toItemViews(supabase: Supabase, rows: ItemRow[]) {
  const best = await bestByItem(
    supabase,
    rows.map((row) => row.id),
  );
  return rows.map((row) => toItemView(row, best.get(row.id)));
}

function toItemView(row: ItemRow, best?: BestRow) {
  const addedPrice = toNumber(row.added_price)!;
  // The lowest counted price, else the last known one (no current price), else what it cost when added.
  const price = toNumber(best?.price ?? row.product.current_price) ?? addedPrice;
  const alert = row.alert
    ? {
        ...row.alert,
        threshold: toNumber(row.alert.threshold)!,
        basePrice: toNumber(row.alert.base_price)!,
      }
    : null;

  return {
    id: row.id,
    productId: row.product.id,
    name: row.product.name,
    shop: best?.shop ?? row.product.shop,
    url: best?.url ?? row.product.url,
    imageUrl: row.product.image_url,
    price,
    /** False when no shop is in stock with a check from the last day. */
    hasCurrentPrice: best?.counted ?? false,
    shopCount: best?.shop_count ?? 1,
    countedCount: best?.counted_count ?? 0,
    addedPrice,
    addedAt: row.added_at,
    note: row.note,
    position: row.position,
    lastCheckedAt: best?.last_checked_at ?? row.product.last_checked_at,
    pct: percentChange(addedPrice, price),
    alert,
    alertLabel:
      alert && alert.enabled
        ? `Alert at ${alert.type === "target" ? formatPrice(alert.threshold) : formatPercent(-alert.threshold)}`
        : null,
    alertTriggerPrice: alert ? alertTriggerPrice(alert) : null,
  };
}

export type ItemView = ReturnType<typeof toItemView>;

/** One row of the Prices overview. */
export type ShopView = {
  productId: string;
  shop: string;
  url: string;
  price: number | null;
  counted: boolean;
  /** Why a shop doesn't count: out of stock, or its last check failed or is over a day old. */
  status: "counted" | "out-of-stock" | "stale";
  source: "own" | "shared" | "confirmed";
  lastCheckedAt: string | null;
};

/** "My order": the owner's ranking, most wanted first. */
const byPosition = (a: ItemView, b: ItemView) => a.position - b.position || a.addedAt.localeCompare(b.addedAt);

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function summarize(items: ItemView[]) {
  const drops = items.filter((i) => i.pct < 0).length;
  const alerts = items.filter((i) => i.alert?.enabled).length;
  return {
    count: items.length,
    total: items.reduce((sum, i) => sum + i.price, 0),
    saved: items.reduce((sum, i) => sum + Math.max(0, i.addedPrice - i.price), 0),
    drops,
    alerts,
    countLabel: plural(items.length, "item"),
    dropsLabel: plural(drops, "price drop"),
    alertsLabel: plural(alerts, "alert"),
  };
}

export async function getOverview() {
  const user = await getCurrentUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wishlists")
    .select(`id, name, created_at, share_token, items(${ITEM_FIELDS})`)
    .order("created_at", { ascending: true });
  if (error) throw error;

  const views = await toItemViews(
    supabase,
    data.flatMap((list) => list.items as unknown as ItemRow[]),
  );
  const viewById = new Map(views.map((view) => [view.id, view]));
  const lists = data.map((list) => {
    const items = (list.items as unknown as ItemRow[]).map((row) => viewById.get(row.id)!).sort(byPosition);
    return { id: list.id, name: list.name, shared: list.share_token !== null, items, ...summarize(items) };
  });
  // "New price drops": items with an unread alert (drop or target), largest drop first.
  const { data: unread, error: unreadError } = await supabase
    .from("notifications")
    .select("item_id")
    .eq("user_id", user.id)
    .is("read_at", null);
  if (unreadError) throw unreadError;
  const unreadIds = new Set(unread.map((n) => n.item_id));
  const newDrops = lists
    .flatMap((list) => list.items.filter((i) => unreadIds.has(i.id)).map((item) => ({ ...item, listName: list.name })))
    .sort((a, b) => a.pct - b.pct);

  return { lists, newDrops, itemCount: lists.reduce((n, l) => n + l.count, 0) };
}

export type ListFilter = "all" | "drop" | "alert";
export type ListSort = "manual" | "drop" | "price" | "recent";

export async function getWishlist(id: string, filter: ListFilter = "all", sort: ListSort = "manual") {
  await getCurrentUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wishlists")
    .select(`id, name, share_token, items(${ITEM_FIELDS})`)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) notFound();

  const all = (await toItemViews(supabase, data.items as unknown as ItemRow[])).sort(byPosition);
  const items = all
    .filter((i) => filter === "all" || (filter === "drop" && i.pct < 0) || (filter === "alert" && i.alert?.enabled))
    .sort((a, b) =>
      sort === "price"
        ? a.price - b.price
        : sort === "recent"
          ? b.addedAt.localeCompare(a.addedAt)
          : sort === "drop"
            ? a.pct - b.pct
            : 0,
    );
  const { data: others } = await supabase.from("wishlists").select("id, name").neq("id", id).order("created_at");

  return {
    id: data.id,
    name: data.name,
    shareToken: data.share_token,
    items,
    order: all.map((i) => i.id),
    otherLists: others ?? [],
    ...summarize(all),
  };
}

export async function getItem(id: string) {
  await getCurrentUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("items")
    .select(`${ITEM_FIELDS}, wishlist:wishlists!inner(id, name)`)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) notFound();

  const [item] = await toItemViews(supabase, [data as unknown as ItemRow]);
  const shops = await getShops(supabase, item.id);

  // History starts when this user added the item, and for each shop when it
  // joined the item; the first point is the added price.
  const joined = new Map(shops.map((shop) => [shop.productId, shop.linkedAt]));
  // From a day before the item was added: a shop's price when it joined counts.
  const { data: points, error: pointsError } = await supabase
    .from("price_points")
    .select("product_id, price, checked_at")
    .in("product_id", [...joined.keys()])
    .gt("checked_at", new Date(Date.parse(item.addedAt) - DAY_MS).toISOString())
    .order("checked_at", { ascending: true });
  if (pointsError) throw pointsError;

  // The item's own shop starts at the added price instead.
  joined.delete(item.productId);
  const shopPoints: ShopPoint[] = [
    { shopId: item.productId, date: item.addedAt, price: item.addedPrice },
    ...points
      .filter((p) => p.product_id === item.productId && p.checked_at > item.addedAt)
      .map((p) => ({ shopId: p.product_id, date: p.checked_at, price: toNumber(p.price)! })),
    ...pointsSinceJoined(
      points.map((p) => ({ shopId: p.product_id, date: p.checked_at, price: toNumber(p.price)! })),
      joined,
    ),
  ];
  const checked = lowestSeries(shopPoints);
  const prices = checked.map((p) => p.price);

  return {
    ...item,
    wishlist: data.wishlist as { id: string; name: string },
    shops,
    // The chart runs to today, at today's lowest price, when there is one.
    history: item.hasCurrentPrice ? [...checked, { date: new Date().toISOString(), price: item.price }] : checked,
    lowest: Math.min(...prices),
    highest: Math.max(...prices),
    average: Math.round(prices.reduce((a, b) => a + b, 0) / prices.length),
  };
}

/** The item's shops: counted ones cheapest first, then the ones that don't count. */
async function getShops(supabase: Supabase, itemId: string): Promise<(ShopView & { linkedAt: string })[]> {
  const { data: links, error } = await supabase
    .from("item_shops")
    .select("product_id, source, linked_at, counted")
    .eq("item_id", itemId);
  if (error) throw error;
  const { data: products, error: productsError } = await supabase
    .from("products")
    .select("id, shop, url, current_price, in_stock, last_checked_at")
    .in(
      "id",
      links.map((link) => link.product_id!),
    );
  if (productsError) throw productsError;
  const byId = new Map(products.map((product) => [product.id, product]));

  return links
    .filter((link) => byId.has(link.product_id!))
    .map((link) => {
      const product = byId.get(link.product_id!)!;
      return {
        productId: product.id,
        shop: product.shop,
        url: product.url,
        price: toNumber(product.current_price),
        counted: link.counted ?? false,
        status: link.counted ? "counted" : product.in_stock === false ? "out-of-stock" : "stale",
        source: link.source as ShopView["source"],
        lastCheckedAt: product.last_checked_at,
        linkedAt: link.linked_at!,
      } satisfies ShopView & { linkedAt: string };
    })
    .sort(
      (a, b) =>
        Number(b.counted) - Number(a.counted) ||
        (a.price ?? Infinity) - (b.price ?? Infinity) ||
        a.shop.localeCompare(b.shop),
    );
}

export type NotificationFilter = "all" | "unread" | "target";

export async function getNotifications(filter: NotificationFilter = "all") {
  const user = await getCurrentUser();
  const supabase = await createClient();
  let query = supabase
    .from("notifications")
    .select(
      "id, kind, price, pct, read_at, created_at, shop:products!notifications_product_id_fkey(shop), item:items!inner(id, product:products!items_product_id_fkey!inner(name), wishlist:wishlists!inner(name))",
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);
  if (filter === "unread") query = query.is("read_at", null);
  if (filter === "target") query = query.eq("kind", "target");

  const { data, error } = await query;
  if (error) throw error;
  const multiShop = await multiShopItemIds(
    supabase,
    data.map((n) => n.item.id),
  );
  return data.map((n) => ({
    id: n.id,
    itemId: n.item.id,
    name: n.item.product.name,
    listName: n.item.wishlist.name,
    kind: n.kind,
    shop: multiShop.has(n.item.id) ? n.shop?.shop : undefined,
    price: toNumber(n.price)!,
    pct: Math.round(toNumber(n.pct)!),
    unread: n.read_at === null,
    createdAt: n.created_at,
  }));
}

export async function getUnreadCount() {
  const user = await getCurrentUser();
  const supabase = await createClient();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .is("read_at", null);
  return count ?? 0;
}

/** Name, email and notification settings, read once per request. */
export const getProfile = cache(async () => {
  const user = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("display_name, email_alerts, daily_digest")
    .eq("user_id", user.id)
    .single();
  return {
    name: data?.display_name ?? null,
    email: user.email,
    emailAlerts: data?.email_alerts ?? true,
    dailyDigest: data?.daily_digest ?? false,
  };
});

/** How much an account deletion takes with it. */
export async function getAccountCounts() {
  await getCurrentUser();
  const supabase = await createClient();
  const [lists, items] = await Promise.all([
    supabase.from("wishlists").select("id", { count: "exact", head: true }),
    supabase.from("items").select("id", { count: "exact", head: true }),
  ]);
  return { lists: lists.count ?? 0, items: items.count ?? 0 };
}

export async function getWishlistNames() {
  await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase.from("wishlists").select("id, name").order("created_at");
  return data ?? [];
}

/** Items whose product or shop name contains `q`, across all the user's lists. */
export async function searchItems(q: string) {
  await getCurrentUser();
  // Escape LIKE wildcards, then quote the value so commas and brackets can't break the filter.
  const like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
  const pattern = `"${like.replace(/["\\]/g, "\\$&")}"`;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("items")
    .select(`${ITEM_FIELDS}, wishlist:wishlists!inner(id, name)`)
    .or(`name.ilike.${pattern},shop.ilike.${pattern}`, { referencedTable: "product" })
    .limit(50);
  if (error) throw error;
  const views = await toItemViews(supabase, data as unknown as ItemRow[]);
  return views.map((view, i) => ({
    ...view,
    listName: (data[i].wishlist as { name: string }).name,
  }));
}

type SharedListRow = {
  name: string;
  owner_name: string | null;
  last_checked_at: string | null;
  items: {
    id: string;
    name: string;
    shop: string;
    url: string;
    image_url: string | null;
    price: number | string;
    added_price: number | string;
    note: string | null;
  }[];
};

/**
 * A shared list as a guest sees it. No sign-in needed: shared_list() returns
 * only what the share dialog promises, so this never touches the tables.
 */
export const getSharedList = cache(async (token: string) => {
  if (!SHARE_TOKEN_PATTERN.test(token)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shared_list", { p_token: token });
  if (error) throw error;
  if (!data) notFound();

  const list = data as unknown as SharedListRow;
  return {
    name: list.name,
    ownerName: list.owner_name,
    lastCheckedAt: list.last_checked_at,
    items: list.items.map((item) => {
      const price = toNumber(item.price)!;
      return {
        id: item.id,
        name: item.name,
        shop: item.shop,
        url: item.url,
        imageUrl: item.image_url,
        price,
        pct: percentChange(toNumber(item.added_price)!, price),
        note: item.note,
      };
    }),
  };
});
