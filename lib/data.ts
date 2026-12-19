import "server-only";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { alertTriggerPrice } from "@/lib/alerts/evaluate";
import { formatPercent, formatPrice, percentChange, toNumber } from "@/lib/money";
import { SHARE_TOKEN_PATTERN } from "@/lib/share";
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
  "id, added_price, added_at, note, position, product:products!inner(id, url, shop, name, image_url, current_price, previous_price, price_changed_at, last_checked_at), alert:alerts(id, type, threshold, base_price, enabled, email)";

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
    previous_price: number | string | null;
    price_changed_at: string | null;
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

function toItemView(row: ItemRow) {
  const addedPrice = toNumber(row.added_price)!;
  const price = toNumber(row.product.current_price) ?? addedPrice;
  const previous = toNumber(row.product.previous_price);
  const alert = row.alert
    ? {
        ...row.alert,
        threshold: toNumber(row.alert.threshold)!,
        basePrice: toNumber(row.alert.base_price)!,
      }
    : null;
  const droppedToday =
    previous !== null &&
    price < previous &&
    row.product.price_changed_at !== null &&
    Date.now() - Date.parse(row.product.price_changed_at) < DAY_MS;

  return {
    id: row.id,
    productId: row.product.id,
    name: row.product.name,
    shop: row.product.shop,
    url: row.product.url,
    imageUrl: row.product.image_url,
    price,
    addedPrice,
    addedAt: row.added_at,
    note: row.note,
    position: row.position,
    lastCheckedAt: row.product.last_checked_at,
    pct: percentChange(addedPrice, price),
    droppedToday,
    todayPct: droppedToday ? percentChange(previous, price) : 0,
    alert,
    alertLabel:
      alert && alert.enabled
        ? `Alert at ${alert.type === "target" ? formatPrice(alert.threshold) : formatPercent(-alert.threshold)}`
        : null,
    alertTriggerPrice: alert ? alertTriggerPrice(alert) : null,
  };
}

export type ItemView = ReturnType<typeof toItemView>;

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
  await getCurrentUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wishlists")
    .select(`id, name, created_at, share_token, items(${ITEM_FIELDS})`)
    .order("created_at", { ascending: true });
  if (error) throw error;

  const lists = data.map((list) => {
    const items = (list.items as unknown as ItemRow[]).map(toItemView).sort(byPosition);
    return { id: list.id, name: list.name, shared: list.share_token !== null, items, ...summarize(items) };
  });
  const dropsToday = lists
    .flatMap((list) => list.items.filter((i) => i.droppedToday).map((item) => ({ ...item, listName: list.name })))
    .sort((a, b) => a.todayPct - b.todayPct);

  return { lists, dropsToday, itemCount: lists.reduce((n, l) => n + l.count, 0) };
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

  const all = (data.items as unknown as ItemRow[]).map(toItemView).sort(byPosition);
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

  const item = toItemView(data as unknown as ItemRow);
  // History starts when this user added the item; the first point is the added price.
  const { data: points, error: pointsError } = await supabase
    .from("price_points")
    .select("price, checked_at")
    .eq("product_id", item.productId)
    .gt("checked_at", item.addedAt)
    .order("checked_at", { ascending: true });
  if (pointsError) throw pointsError;

  const history = [
    { date: item.addedAt, price: item.addedPrice },
    ...points.map((p) => ({ date: p.checked_at, price: toNumber(p.price)! })),
  ];
  const prices = history.map((p) => p.price);

  return {
    ...item,
    wishlist: data.wishlist as { id: string; name: string },
    history,
    lowest: Math.min(...prices),
    highest: Math.max(...prices),
    average: Math.round(prices.reduce((a, b) => a + b, 0) / prices.length),
  };
}

export type NotificationFilter = "all" | "unread" | "target";

export async function getNotifications(filter: NotificationFilter = "all") {
  const user = await getCurrentUser();
  const supabase = await createClient();
  let query = supabase
    .from("notifications")
    .select(
      "id, kind, price, pct, read_at, created_at, item:items!inner(id, product:products!inner(name), wishlist:wishlists!inner(name))",
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);
  if (filter === "unread") query = query.is("read_at", null);
  if (filter === "target") query = query.eq("kind", "target");

  const { data, error } = await query;
  if (error) throw error;
  return data.map((n) => ({
    id: n.id,
    itemId: n.item.id,
    name: n.item.product.name,
    listName: n.item.wishlist.name,
    kind: n.kind,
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
  return data.map((row) => ({
    ...toItemView(row as unknown as ItemRow),
    listName: (row.wishlist as { name: string }).name,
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
