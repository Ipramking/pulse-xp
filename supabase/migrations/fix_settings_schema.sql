-- Fix Settings Schema & Persistence
-- Adds potentially missing columns for User Settings if they don't exist.
-- Also ensures the Update Policy is correct.

-- 1. Safely add columns (Postgres doesn't have 'ADD COLUMN IF NOT EXISTS' in all versions, 
-- so we use a DO block or just ignore errors. But simple ALTER TABLE ADD COLUMN IF NOT EXISTS works in newer Postgres 9.6+)

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS timezone TEXT DEFAULT 'UTC';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS audio_coaching_enabled BOOLEAN DEFAULT true;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS auto_adjust_difficulty BOOLEAN DEFAULT true;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS recovery_bias BOOLEAN DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS default_rest_time INTEGER DEFAULT 30;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS preferred_days INTEGER[] DEFAULT '{1,2,3,4,5}';

-- 2. Verify RLS for Update
-- Ensure users can definitely update their own profile rows.

DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles 
FOR UPDATE USING (auth.uid() = user_id);

-- 3. Grant permissions (just in case)
GRANT UPDATE ON public.profiles TO authenticated;
GRANT SELECT ON public.profiles TO authenticated;
