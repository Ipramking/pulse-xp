-- Fix calculate_xp_for_level function search_path
CREATE OR REPLACE FUNCTION public.calculate_xp_for_level(level INTEGER)
RETURNS INTEGER
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
BEGIN
  RETURN FLOOR(100 * POWER(level, 1.5))::INTEGER;
END;
$$;