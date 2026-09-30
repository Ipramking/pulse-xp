-- Fixes "Failed to enable notifications" on Android (and silently on web
-- too). Both nativePush.ts's registerNativePush and useNotifications.tsx's
-- web subscribe path upsert with onConflict: "user_id,endpoint", but no
-- unique constraint on that pair ever existed - Postgres rejects any upsert
-- whose ON CONFLICT target has no matching unique/exclusion constraint, so
-- every single enable attempt failed at the DB layer regardless of platform
-- or permission state.
alter table public.push_subscriptions
  add constraint push_subscriptions_user_endpoint_key unique (user_id, endpoint);
