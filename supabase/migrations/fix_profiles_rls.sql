-- Fix Profiles RLS for Social Features
-- Critical: Currently users can ONLY see their own profile.
-- This blocks Friend Search, Leaderboard Names, and Challenge Participants.

DROP POLICY IF EXISTS "Users view own profile" ON public.profiles;

-- Allow authenticated users to view all profiles (needed for social features)
CREATE POLICY "Users view all profiles" ON public.profiles 
FOR SELECT USING (true);

-- Ensure Update/Insert/Delete remain restricted to owner
DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles 
FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users insert own profile" ON public.profiles;
CREATE POLICY "Users insert own profile" ON public.profiles 
FOR INSERT WITH CHECK (auth.uid() = user_id);
