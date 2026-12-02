-- "My order": items keep the position their owner gives them, most wanted
-- first. Shared lists show items in this order. New and moved items go to the
-- end of their list (set by the server actions).

alter table public.items add column position integer;

update public.items i
set position = o.position
from (
  select id, (row_number() over (partition by wishlist_id order by added_at) - 1)::integer as position
  from public.items
) o
where o.id = i.id;

alter table public.items alter column position set not null;

create index items_wishlist_position_idx on public.items (wishlist_id, position);

-- Rewrite a list's order in one statement. security invoker, so RLS decides
-- which rows the caller may touch; ids from other lists are ignored.
create function public.reorder_items(p_wishlist_id uuid, p_item_ids uuid[])
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.items i
  set position = o.ordinality - 1
  from unnest(p_item_ids) with ordinality as o (id, ordinality)
  where i.id = o.id and i.wishlist_id = p_wishlist_id;
$$;

revoke execute on function public.reorder_items(uuid, uuid[]) from public;
grant execute on function public.reorder_items(uuid, uuid[]) to authenticated;

-- Guests see the list in its owner's order.
create or replace function public.shared_list(p_token text)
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
