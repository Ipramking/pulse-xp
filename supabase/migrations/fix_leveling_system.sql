-- Fix Leveling System
-- Run this to update the award_xp function with proper level calculation

CREATE OR REPLACE FUNCTION award_xp(p_user_id UUID, p_xp_amount INTEGER)
RETURNS TABLE (
  new_total_xp INTEGER,
  new_level INTEGER,
  xp_to_next INTEGER,
  leveled_up BOOLEAN
) AS $$
DECLARE
  v_current_xp INTEGER;
  v_current_level INTEGER;
  v_new_level INTEGER;
  v_xp_for_next_level INTEGER;
  v_leveled_up BOOLEAN := false;
BEGIN
  -- Get or create progression
  SELECT total_xp, current_level INTO v_current_xp, v_current_level
  FROM public.user_progression WHERE user_id = p_user_id;

  IF NOT FOUND THEN
    INSERT INTO public.user_progression (user_id, total_xp, current_level)
    VALUES (p_user_id, 0, 1)
    RETURNING total_xp, current_level INTO v_current_xp, v_current_level;
  END IF;

  -- Add XP
  v_current_xp := v_current_xp + p_xp_amount;
  
  -- Calculate new level based on total XP
  -- Level formula: Each level requires 100 * (level^1.5) XP
  -- Level 1->2: 100 XP
  -- Level 2->3: ~282 XP total (100 + 182)
  -- Level 3->4: ~620 XP total (282 + 338)
  v_new_level := 1;
  DECLARE
    v_xp_threshold INTEGER := 0;
    v_next_threshold INTEGER := 100;
  BEGIN
    WHILE v_current_xp >= v_next_threshold LOOP
      v_new_level := v_new_level + 1;
      v_xp_threshold := v_next_threshold;
      v_next_threshold := v_xp_threshold + FLOOR(100 * POWER(v_new_level, 1.5));
    END LOOP;
    
    -- XP needed for NEXT level
    v_xp_for_next_level := v_next_threshold - v_xp_threshold;
  END;

  -- Check if leveled up
  IF v_new_level > v_current_level THEN
    v_leveled_up := true;
  END IF;

  -- Update progression
  UPDATE public.user_progression
  SET 
    total_xp = v_current_xp,
    current_level = v_new_level,
    xp_to_next_level = v_xp_for_next_level
  WHERE user_id = p_user_id;

  RETURN QUERY SELECT v_current_xp, v_new_level, v_xp_for_next_level, v_leveled_up;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
