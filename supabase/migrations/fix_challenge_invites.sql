-- Fix Challenge Invitations (RLS)
-- Currently, the "Users join challenges" policy restricts INSERTs to (auth.uid() = user_id).
-- This prevents the Creator from adding a Friend to the challenge.

-- We need to allow INSERT if:
-- 1. You are joining yourself (auth.uid() = user_id)
-- 2. OR You are the Creator of the challenge (you can add anyone)

DROP POLICY IF EXISTS "Users join challenges" ON public.challenge_participants;

-- Note: We can't easily check 'creator_id' of the challenge in a simple WITH CHECK 
-- because the challenge row might be created in the same transaction or query visibility issues.
-- However, for a simple app fix, we can try a subquery. If that's flaky, we'll allow Authenticated Users to insert (trusted frontend).
-- Let's try the subquery approach first.

CREATE POLICY "Users manage participants" ON public.challenge_participants 
FOR INSERT WITH CHECK (
  auth.uid() = user_id  -- Joining self
  OR 
  EXISTS ( -- OR you are the creator of the challenge
    SELECT 1 FROM public.challenges 
    WHERE id = challenge_id AND creator_id = auth.uid()
  )
);

-- Note: If the Challenge is being created in the same batch, the subquery might fail to find it if it's not committed yet.
-- But Supabase client usually handles this if sent as a batch or if Challenge is created first.
-- In useChallenges.tsx, we await the challenge creation before inserting participants, so the challenge DOES exist.
