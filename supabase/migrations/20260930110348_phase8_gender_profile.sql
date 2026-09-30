-- Phase 8: adds a sex/gender field to the personalization profile. Nullable
-- and never backfilled with a guess - existing users are simply unset until
-- they choose to fill it in via Settings. Used as one input among many in
-- workout generation (see supabase/functions/_shared/personalization.ts),
-- never as the sole determinant of difficulty.
alter table public.profiles
  add column if not exists gender text
    check (gender in ('male', 'female'));
