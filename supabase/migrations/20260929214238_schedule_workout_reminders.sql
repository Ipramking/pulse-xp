-- Wires up the daily/workout-reminder push notification job. The edge
-- function (send-notification) already existed and is fully timezone- and
-- workout-day-aware, but nothing was ever scheduled to call it, so it never
-- fired. Runs hourly; the function itself only actually sends at each user's
-- local 6am/12pm/6pm.
--
-- The cron secret is read from Vault at call time (name: 'cron_secret') so
-- its value never has to live in a committed migration file.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'send-workout-reminders') then
    perform cron.unschedule('send-workout-reminders');
  end if;
end $$;

select cron.schedule(
  'send-workout-reminders',
  '0 * * * *',
  $cron$
  select net.http_post(
    url := 'https://ovxqyyjfhtzqhgrhbscc.supabase.co/functions/v1/send-notification',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body := '{}'::jsonb
  ) as request_id;
  $cron$
);
