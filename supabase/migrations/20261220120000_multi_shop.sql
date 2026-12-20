-- Several shops per item. An item's shops are its own product, plus every
-- product with the same barcode (shared with everyone tracking it), plus the
-- ones the user confirmed by hand (private), minus the ones they hid.
-- item_shops and item_best are the only definition of that set; the app, the
-- shared list, the checks and the scheduler all read from them.

alter table public.products
  add column gtin text check (gtin ~ '^[0-9]{13,14}$'),
  add column brand text,
  add column mpn text,
  add column in_stock boolean;

-- Not unique: many shops sell the same barcode, that's the point.
create index products_gtin_idx on public.products (gtin) where gtin is not null;

-- Per-user changes to an item's shops. 'confirmed' adds a page without a
-- barcode; 'hidden' takes a shop out of this item's set (for a shared shop or
-- the item's own product). Removing a confirmed shop deletes its row.
create table public.item_offers (
  item_id uuid not null references public.items on delete cascade,
  product_id uuid not null references public.products on delete cascade,
  kind text not null check (kind in ('confirmed', 'hidden')),
  created_at timestamptz not null default now(),
  primary key (item_id, product_id)
);

create index item_offers_product_id_idx on public.item_offers (product_id);

alter table public.item_offers enable row level security;

create policy "own item offers" on public.item_offers
  for all to authenticated
  using (public.owns_item(item_id))
  with check (public.owns_item(item_id));

-- The shop that set the price, for "dropped to €128 at Stride Sports".
alter table public.notifications
  add column product_id uuid references public.products on delete set null;

-- Every shop in every item's set. A shop counts towards the lowest price when
-- it's in stock (or doesn't say), its last check worked and is under a day old.
-- security_invoker: signed-in users only see their own items' shops.
create view public.item_shops with (security_invoker = true) as
select distinct on (m.item_id, m.product_id)
  m.item_id,
  m.product_id,
  m.source,
  m.linked_at,
  (
    p.current_price is not null
    and p.in_stock is not false
    and p.consecutive_failures = 0
    and p.last_checked_at > now() - interval '24 hours'
  ) as counted
from (
  select i.id as item_id, i.product_id, 'own' as source, i.added_at as linked_at, 1 as rank
  from public.items i
  union all
  select o.item_id, o.product_id, 'confirmed', o.created_at, 2
  from public.item_offers o
  where o.kind = 'confirmed'
  union all
  -- Barcode matches of the item's own product and of the shops it confirmed.
  select i.id, p.id, 'shared', greatest(i.added_at, p.created_at), 3
  from public.items i
  join public.products src
    on src.id = i.product_id
    or src.id in (select o.product_id from public.item_offers o where o.item_id = i.id and o.kind = 'confirmed')
  join public.products p on p.gtin = src.gtin
  where src.gtin is not null
) m
join public.products p on p.id = m.product_id
where not exists (
  select 1 from public.item_offers h
  where h.item_id = m.item_id and h.product_id = m.product_id and h.kind = 'hidden'
)
order by m.item_id, m.product_id, m.rank;

-- One row per item: its lowest counted shop, or when none counts, the shop
-- with the most recent known price, preferring one that wasn't out of stock
-- (counted = false tells them apart).
create view public.item_best with (security_invoker = true) as
select distinct on (s.item_id)
  s.item_id,
  s.product_id,
  p.shop,
  p.url,
  p.current_price as price,
  p.last_checked_at,
  s.counted,
  count(*) over (partition by s.item_id)::int as shop_count,
  (count(*) filter (where s.counted) over (partition by s.item_id))::int as counted_count
from public.item_shops s
join public.products p on p.id = s.product_id
order by
  s.item_id,
  s.counted desc,
  p.current_price is null,
  case when s.counted then p.current_price end,
  p.in_stock is false,
  p.last_checked_at desc nulls last,
  s.source = 'own' desc,
  s.product_id;

revoke all on public.item_shops, public.item_best from anon;
grant select on public.item_shops, public.item_best to authenticated, service_role;

-- Users can read the products (and price points) of every shop they track,
-- not just the one they added. Starts from the caller's items to stay cheap:
-- RLS runs this once per product row.
create or replace function public.tracks_product(p_product_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.items i
    join public.wishlists w on w.id = i.wishlist_id
    where w.user_id = (select auth.uid())
      and (
        i.product_id = p_product_id
        or exists (
          select 1 from public.item_offers o
          where o.item_id = i.id and o.product_id = p_product_id and o.kind = 'confirmed'
        )
        or exists (
          select 1
          from public.products target
          join public.products src on src.gtin = target.gtin
          where target.id = p_product_id
            and (
              src.id = i.product_id
              or exists (
                select 1 from public.item_offers o
                where o.item_id = i.id and o.product_id = src.id and o.kind = 'confirmed'
              )
            )
        )
      )
  );
$$;

-- The scheduler checks every shop in any item's set, not only items' own products.
create function public.products_to_check(p_stale_before timestamptz, p_max_failures int)
returns table (id uuid, url text)
language sql
stable
set search_path = ''
as $$
  select p.id, p.url
  from public.products p
  where (p.last_checked_at is null or p.last_checked_at < p_stale_before)
    and p.consecutive_failures < p_max_failures
    and exists (select 1 from public.item_shops s where s.product_id = p.id)
  order by p.last_checked_at asc nulls first;
$$;

revoke execute on function public.products_to_check(timestamptz, int) from public, anon, authenticated;
grant execute on function public.products_to_check(timestamptz, int) to service_role;

-- Guests see each item's lowest counted price and its shop.
create or replace function public.shared_list(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'name', w.name,
    'owner_name', (select pr.display_name from public.profiles pr where pr.user_id = w.user_id),
    'items', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', i.id,
            'name', p.name,
            'shop', coalesce(b.shop, p.shop),
            'url', coalesce(b.url, p.url),
            'image_url', p.image_url,
            'price', coalesce(b.price, i.added_price),
            'added_price', i.added_price,
            'note', i.note
          )
          order by i.position, i.added_at
        )
        from public.items i
        join public.products p on p.id = i.product_id
        left join public.item_best b on b.item_id = i.id
        where i.wishlist_id = w.id
      ),
      '[]'::jsonb
    ),
    'last_checked_at', (
      select max(b.last_checked_at)
      from public.items i
      join public.item_best b on b.item_id = i.id
      where i.wishlist_id = w.id
    )
  )
  from public.wishlists w
  where w.share_token = p_token;
$$;
