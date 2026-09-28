-- Fix user level based on actual XP
-- Run this to recalculate your correct level from your 1,337 XP

DO $$
DECLARE
  v_user_id UUID;
  v_total_xp INTEGER;
  v_correct_level INTEGER := 1;
  v_xp_spent INTEGER := 0;
  v_xp_for_next INTEGER;
BEGIN
  -- Get your user
  SELECT id INTO v_user_id FROM auth.users ORDER BY created_at DESC LIMIT 1;
  
  -- Get current XP
  SELECT total_xp INTO v_total_xp FROM public.user_progression WHERE user_id = v_user_id;
  
  -- Calculate correct level
  LOOP
    v_xp_for_next := public.calculate_xp_for_level(v_correct_level);
    EXIT WHEN (v_total_xp - v_xp_spent) < v_xp_for_next;
    v_xp_spent := v_xp_spent + v_xp_for_next;
    v_correct_level := v_correct_level + 1;
  END LOOP;
  
  -- Update to correct level
  UPDATE public.user_progression
  SET 
    current_level = v_correct_level,
    xp_to_next_level = public.calculate_xp_for_level(v_correct_level)
  WHERE user_id = v_user_id;
  
  RAISE NOTICE 'Fixed: % XP = Level % (was incorrect)', v_total_xp, v_correct_level;
END;
$$;
