-- Add is_public column to challenges table (default false for privacy)
ALTER TABLE public.challenges 
ADD COLUMN is_public boolean NOT NULL DEFAULT false;

-- Add share_code column for challenge sharing
ALTER TABLE public.challenges 
ADD COLUMN share_code text UNIQUE;

-- Create index for faster share_code lookups
CREATE INDEX idx_challenges_share_code ON public.challenges(share_code) WHERE share_code IS NOT NULL;

-- Create index for public challenges
CREATE INDEX idx_challenges_is_public ON public.challenges(is_public) WHERE is_public = true;

-- Drop existing SELECT policy to replace it
DROP POLICY IF EXISTS "Users can view challenges they participate in or created" ON public.challenges;

-- Create new SELECT policy that allows viewing public challenges too
CREATE POLICY "Users can view challenges they created, joined, or public" 
ON public.challenges 
FOR SELECT 
USING (
  (creator_id = auth.uid()) 
  OR can_access_challenge(auth.uid(), id) 
  OR (is_public = true)
);