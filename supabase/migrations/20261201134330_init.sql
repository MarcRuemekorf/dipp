-- Dipp: wishlists with price alerts.
--
-- Ownership chain: auth.users → wishlists → items → alerts.
-- Products (and their price_points) are shared between every user tracking
-- the same normalized URL, so each product is scraped once per check.
-- Only the service role (server actions, Trigger.dev jobs) writes products,
-- price_points and notifications; browsers can only read what they track.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

create type public.alert_type as enum ('target', 'percent');
create type public.notification_kind as enum ('drop', 'target');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email_alerts boolean not null default true,
  daily_digest boolean not null default false,
  last_digest_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.wishlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);

create index wishlists_user_id_idx on public.wishlists (user_id);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  url text not null unique, -- normalized, see lib/pricing/normalize-url.ts
  shop text not null,
  name text not null,
  image_url text,
  current_price numeric(10, 2) check (current_price >= 0),
  previous_price numeric(10, 2) check (previous_price >= 0),
  price_changed_at timestamptz,
  currency text not null default 'EUR' check (currency = 'EUR'),
  last_checked_at timestamptz,
  consecutive_failures integer not null default 0,
  created_at timestamptz not null default now()
);

create index products_last_checked_at_idx on public.products (last_checked_at nulls first);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  wishlist_id uuid not null references public.wishlists (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  -- Price history starts here: the first data point is the price when added.
  added_price numeric(10, 2) not null check (added_price >= 0),
  added_at timestamptz not null default now(),
  unique (wishlist_id, product_id)
);

create index items_product_id_idx on public.items (product_id);

create table public.price_points (
  id bigint generated always as identity primary key,
  product_id uuid not null references public.products (id) on delete cascade,
  price numeric(10, 2) not null check (price >= 0),
  checked_at timestamptz not null default now()
);

create index price_points_product_checked_idx on public.price_points (product_id, checked_at desc);

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null unique references public.items (id) on delete cascade,
  type public.alert_type not null,
  -- target: a price in EUR; percent: a drop in % (e.g. 15 = 15%).
  threshold numeric(10, 2) not null check (threshold > 0),
  -- Reference price for percent alerts: the price when the alert was saved.
  base_price numeric(10, 2) not null check (base_price >= 0),
  enabled boolean not null default true,
  email boolean not null default true,
  -- Set when the alert fires; cleared when the condition stops holding (re-arm).
  last_triggered_price numeric(10, 2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (type <> 'percent' or threshold < 100)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  kind public.notification_kind not null,
  price numeric(10, 2) not null,
  pct numeric(5, 2) not null, -- drop vs. the item's added_price
  read_at timestamptz,
  emailed_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_user_created_idx on public.notifications (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- security definer so policies don't recurse through each other's RLS.
create function public.owns_wishlist(p_wishlist_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.wishlists w
    where w.id = p_wishlist_id and w.user_id = (select auth.uid())
  );
$$;

create function public.owns_item(p_item_id uuid)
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
    where i.id = p_item_id and w.user_id = (select auth.uid())
  );
$$;

create function public.tracks_product(p_product_id uuid)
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
    where i.product_id = p_product_id and w.user_id = (select auth.uid())
  );
$$;

-- Every new user gets a profile row with default notification settings.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger alerts_touch_updated_at
  before update on public.alerts
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.wishlists enable row level security;
alter table public.products enable row level security;
alter table public.items enable row level security;
alter table public.price_points enable row level security;
alter table public.alerts enable row level security;
alter table public.notifications enable row level security;

create policy "own profile: read" on public.profiles
  for select to authenticated using (user_id = (select auth.uid()));
create policy "own profile: update" on public.profiles
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "own wishlists" on public.wishlists
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "tracked products: read" on public.products
  for select to authenticated using (public.tracks_product(id));

create policy "own items" on public.items
  for all to authenticated
  using (public.owns_wishlist(wishlist_id))
  with check (public.owns_wishlist(wishlist_id));

create policy "tracked price points: read" on public.price_points
  for select to authenticated using (public.tracks_product(product_id));

create policy "own alerts" on public.alerts
  for all to authenticated
  using (public.owns_item(item_id))
  with check (public.owns_item(item_id));

create policy "own notifications: read" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
-- Users may only mark notifications as read; nothing else changes.
create policy "own notifications: mark read" on public.notifications
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

revoke execute on function public.owns_wishlist(uuid) from anon;
revoke execute on function public.owns_item(uuid) from anon;
revoke execute on function public.tracks_product(uuid) from anon;
