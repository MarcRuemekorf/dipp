-- The per-alert "Email me when this alert triggers" checkbox is gone: whether
-- alert emails go out is now only the profile's "Price alert emails" setting.
-- Alerts saved with the checkbox off would otherwise stay silent until re-saved.
-- The column stays (check-product still reads it) and already defaults to true.

update public.alerts set email = true where email = false;
