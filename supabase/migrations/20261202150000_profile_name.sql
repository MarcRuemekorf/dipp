-- A name for the profile page, the account menu and shared lists
-- ("Marc's wishlist"). Optional: null means the owner hasn't set one.

alter table public.profiles
  add column display_name text check (char_length(display_name) between 1 and 50);

-- Guests see the owner's name, nothing else from their profile.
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
            'shop', p.shop,
            'url', p.url,
            'image_url', p.image_url,
            'price', coalesce(p.current_price, i.added_price),
            'added_price', i.added_price,
            'note', i.note
          )
          order by i.position, i.added_at
        )
        from public.items i
        join public.products p on p.id = i.product_id
        where i.wishlist_id = w.id
      ),
      '[]'::jsonb
    ),
    'last_checked_at', (
      select max(p.last_checked_at)
      from public.items i
      join public.products p on p.id = i.product_id
      where i.wishlist_id = w.id
    )
  )
  from public.wishlists w
  where w.share_token = p_token;
$$;
