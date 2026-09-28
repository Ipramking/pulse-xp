-- Challenge Rewards & History Support
-- 1. ADD `reward_xp` column to challenges (if not exists)
-- 2. CREATE `claim_challenge_reward` function to securely award XP and mark as completed.

-- 1. Add reward_xp (default 100 XP for challenges)
ALTER TABLE public.challenges ADD COLUMN IF NOT EXISTS reward_xp INTEGER DEFAULT 100;

-- 2. Function to claim reward
CREATE OR REPLACE FUNCTION claim_challenge_reward(p_challenge_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_participant_id UUID;
  v_user_id UUID;
  v_status TEXT;
  v_target INTEGER;
  v_progress INTEGER;
  v_reward_xp INTEGER;
  v_challenge_type TEXT;
  v_new_xp INTEGER;
BEGIN
  v_user_id := auth.uid();
  
  -- Get participant info
  SELECT id, status, current_progress 
  INTO v_participant_id, v_status, v_progress
  FROM public.challenge_participants 
  WHERE challenge_id = p_challenge_id AND user_id = v_user_id;
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'message', 'Not a participant');
  END IF;
  
  IF v_status = 'completed' THEN
    RETURN jsonb_build_object('success', false, 'message', 'Already claimed');
  END IF;

  -- Get challenge info
  SELECT target_value, reward_xp, challenge_type 
  INTO v_target, v_reward_xp, v_challenge_type
  FROM public.challenges 
  WHERE id = p_challenge_id;

  -- Verify completion
  IF v_progress < v_target THEN
    RETURN jsonb_build_object('success', false, 'message', 'Goal not reached yet');
  END IF;

  -- Award XP (using existing independent logic or direct update)
  -- We'll use the existing award_xp function if available, or do it manually.
  -- Let's retry using the award_xp function we saw in master_schema.
  
  PERFORM public.award_xp(v_user_id, v_reward_xp);

  -- Mark as completed
  UPDATE public.challenge_participants
  SET status = 'completed', completed_at = now()
  WHERE id = v_participant_id;

  RETURN jsonb_build_object('success', true, 'xp_awarded', v_reward_xp);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
