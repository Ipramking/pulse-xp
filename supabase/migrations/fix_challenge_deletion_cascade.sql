-- Fix Challenge Deletion (Cascade)
-- Deleting a challenge fails if it has participants because of Foreign Key constraints.
-- We need to change the constraint to ON DELETE CASCADE so participants are auto-removed.

-- 1. Drop existing FK constraint on challenge_participants
ALTER TABLE public.challenge_participants
DROP CONSTRAINT IF EXISTS challenge_participants_challenge_id_fkey;

-- 2. Re-add FK with ON DELETE CASCADE
ALTER TABLE public.challenge_participants
ADD CONSTRAINT challenge_participants_challenge_id_fkey
FOREIGN KEY (challenge_id)
REFERENCES public.challenges(id)
ON DELETE CASCADE;

-- 3. Also do this for creator_id on challenges (optional safety, so if user is deleted, their challenges go too)
ALTER TABLE public.challenges
DROP CONSTRAINT IF EXISTS challenges_creator_id_fkey;

ALTER TABLE public.challenges
ADD CONSTRAINT challenges_creator_id_fkey
FOREIGN KEY (creator_id)
REFERENCES auth.users(id)
ON DELETE CASCADE;
