-- Share a wishlist by link, with a note per item for the people you share with.
--
-- A list is shared while it has a share_token. Turning sharing off clears the
-- token, so the old link stops working; turning it on again makes a new one.

alter table public.wishlists
  add column share_token text unique check (share_token ~ '^[0-9a-f]{20}$');

alter table public.items
  add column note text check (char_length(note) between 1 and 280);

-- What a guest with the link may see: the list's name and its items' names,
-- shops, links, prices and notes. Never alerts, notifications or the owner.
-- security definer because guests have no session for RLS to check; the token
-- is the permission.
create function public.shared_list(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'name', w.name,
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
          order by i.added_at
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

revoke execute on function public.shared_list(text) from public;
grant execute on function public.shared_list(text) to anon, authenticated;
