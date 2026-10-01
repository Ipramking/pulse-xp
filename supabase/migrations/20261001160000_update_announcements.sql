-- Update announcements: know which app version each Android device runs, and
-- remember which release we already nudged it about so nobody is pinged twice.
alter table public.push_subscriptions
  add column if not exists app_version text,
  add column if not exists update_notified_for text;
