-- Fix Challenge Deletion and Visibility
-- 1. ADD DELETE policy for challenges (missing previously)
-- 2. ENSURE public challenges are visible (already done in previous step, but double checking)

-- Allow creators to delete their challenges
DROP POLICY IF EXISTS "Users delete own challenges" ON public.challenges;
CREATE POLICY "Users delete own challenges" ON public.challenges 
FOR DELETE USING (auth.uid() = creator_id);

-- Verify/Fix public challenge visibility (just in case)
DROP POLICY IF EXISTS "Users view public challenges" ON public.challenges;
CREATE POLICY "Users view public challenges" ON public.challenges 
FOR SELECT USING (is_public = true OR auth.uid() = creator_id OR id IN (
    SELECT challenge_id FROM public.challenge_participants WHERE user_id = auth.uid()
)); -- Also allow viewing if you are a participant (even if private)
