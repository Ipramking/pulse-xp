-- Fix award_xp logic to correctly calculate level based on total XP
CREATE OR REPLACE FUNCTION public.award_xp(
  p_user_id UUID,
  p_xp_amount INTEGER
)
RETURNS TABLE(new_total_xp INTEGER, new_level INTEGER, leveled_up BOOLEAN, xp_to_next INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_current_xp INTEGER;
  v_old_level INTEGER;
  v_new_xp INTEGER;
  v_new_level INTEGER;
  v_xp_needed INTEGER;
  v_leveled_up BOOLEAN := false;
  v_temp_level INTEGER := 1;
  v_temp_xp INTEGER;
BEGIN
  -- Get current progression
  SELECT total_xp, current_level INTO v_current_xp, v_old_level
  FROM public.user_progression
  WHERE user_id = p_user_id;
  
  -- If no progression exists, create one
  IF v_current_xp IS NULL THEN
    INSERT INTO public.user_progression (user_id, total_xp, current_level, xp_to_next_level)
    VALUES (p_user_id, 0, 1, 100);
    v_current_xp := 0;
    v_old_level := 1;
  END IF;
  
  -- Calculate new TOTAL XP
  v_new_xp := v_current_xp + p_xp_amount;
  
  -- Recalculate level from scratch based on new total XP
  v_temp_xp := v_new_xp;
  
  LOOP
    v_xp_needed := public.calculate_xp_for_level(v_temp_level);
    EXIT WHEN v_temp_xp < v_xp_needed;
    v_temp_xp := v_temp_xp - v_xp_needed;
    v_temp_level := v_temp_level + 1;
  END LOOP;
  
  v_new_level := v_temp_level;
  
  -- Check if leveled up from previous state
  IF v_new_level > v_old_level THEN
    v_leveled_up := true;
  END IF;
  
  -- Update progression
  UPDATE public.user_progression
  SET 
    total_xp = v_new_xp,
    current_level = v_new_level,
    xp_to_next_level = public.calculate_xp_for_level(v_new_level),
    updated_at = now()
  WHERE user_id = p_user_id;
  
  -- Return results
  new_total_xp := v_new_xp;
  new_level := v_new_level;
  leveled_up := v_leveled_up;
  xp_to_next := public.calculate_xp_for_level(v_new_level);
  
  RETURN NEXT;
END;
$$;

-- Migration to fix existing users' levels
DO $$
DECLARE
  r RECORD;
  v_temp_level INTEGER;
  v_temp_xp INTEGER;
  v_xp_needed INTEGER;
BEGIN
  FOR r IN SELECT id, user_id, total_xp FROM public.user_progression LOOP
    v_temp_level := 1;
    v_temp_xp := r.total_xp;
    
    -- Recalculate level
    LOOP
      v_xp_needed := public.calculate_xp_for_level(v_temp_level);
      EXIT WHEN v_temp_xp < v_xp_needed;
      v_temp_xp := v_temp_xp - v_xp_needed;
      v_temp_level := v_temp_level + 1;
    END LOOP;
    
    -- Update if different
    UPDATE public.user_progression
    SET 
      current_level = v_temp_level,
      xp_to_next_level = public.calculate_xp_for_level(v_temp_level)
    WHERE id = r.id;
    
  END LOOP;
END;
$$;
