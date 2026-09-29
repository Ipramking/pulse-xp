-- Support native (FCM) push registrations alongside existing web push subscriptions.
-- For platform='android' rows, `endpoint` holds the FCM registration token and
-- p256dh/auth are unused (web-push-only fields), so they're relaxed to nullable.
ALTER TABLE public.push_subscriptions
  ADD COLUMN platform TEXT NOT NULL DEFAULT 'web' CHECK (platform IN ('web', 'android', 'ios'));

ALTER TABLE public.push_subscriptions
  ALTER COLUMN p256dh DROP NOT NULL,
  ALTER COLUMN auth DROP NOT NULL;
