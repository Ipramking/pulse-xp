-- Fix Friends and Challenges RLS
-- 1. ADDS permissions for Friend Requests (Accept/Decline/Cancel)
-- 2. FIXES Challenge Participant visibility (So you can see others in challenges)

-- ==========================================
-- 1. FIX FRIENDS TABLE
-- ==========================================
-- Current policy "Users manage friends" only allows auth.uid() = user_id (the sender).
-- We need to allow the receiver (friend_id) to also update (accept) and delete (decline/remove).

DROP POLICY IF EXISTS "Users manage friends" ON public.friends;
DROP POLICY IF EXISTS "Users view own friends" ON public.friends;

-- Policy: View (Allow if you are sender OR receiver)
CREATE POLICY "Users view own friends" ON public.friends 
FOR SELECT USING (auth.uid() = user_id OR auth.uid() = friend_id);

-- Policy: Insert (Sender creates request)
CREATE POLICY "Users send requests" ON public.friends 
FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Policy: Update (Receiver accepts/declines)
CREATE POLICY "Users update requests" ON public.friends 
FOR UPDATE USING (auth.uid() = user_id OR auth.uid() = friend_id);

-- Policy: Delete (Sender cancels, Receiver declines, Either removes)
CREATE POLICY "Users delete requests" ON public.friends 
FOR DELETE USING (auth.uid() = user_id OR auth.uid() = friend_id);


-- ==========================================
-- 2. FIX CHALLENGE PARTICIPANTS TABLE
-- ==========================================
-- Current policy "Users view own participation" hides other participants.

DROP POLICY IF EXISTS "Users view own participation" ON public.challenge_participants;

-- Allow viewing all participants (needed for leaderboards/social)
CREATE POLICY "Users view all participants" ON public.challenge_participants 
FOR SELECT USING (true);
