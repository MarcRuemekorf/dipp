-- The init migration revoked these from anon, but functions are executable by
-- PUBLIC by default and anon inherits that. Only signed-in users' RLS policies
-- call them; authenticated and service_role keep their explicit grants.

revoke execute on function public.owns_wishlist(uuid) from public;
revoke execute on function public.owns_item(uuid) from public;
revoke execute on function public.tracks_product(uuid) from public;
