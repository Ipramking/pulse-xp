-- Create security definer function to check challenge access (avoids RLS recursion)
CREATE OR REPLACE FUNCTION public.can_access_challenge(_user_id uuid, _challenge_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.challenges c
    WHERE c.id = _challenge_id
    AND c.creator_id = _user_id
  ) OR EXISTS (
    SELECT 1 FROM public.challenge_participants cp
    WHERE cp.challenge_id = _challenge_id
    AND cp.user_id = _user_id
  )
$$;

-- Drop the existing problematic SELECT policy
DROP POLICY IF EXISTS "Users can view challenges they participate in or created" ON public.challenges;

-- Create new SELECT policy using the security definer function
CREATE POLICY "Users can view challenges they participate in or created"
ON public.challenges
FOR SELECT
TO authenticated
USING (
  creator_id = auth.uid() 
  OR public.can_access_challenge(auth.uid(), id)
);