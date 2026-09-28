-- DIAGNOSTIC SCRIPT
-- Run this to see exactly what is stored in the database for your user.

SELECT 
  p.user_id,
  p.total_xp, 
  p.current_level, 
  p.xp_to_next_level,
  p.updated_at
FROM public.user_progression p
LIMIT 5;

-- Check what the system *thinks* the level costs are:
SELECT 
  1 as level, public.calculate_xp_for_level(1) as cost UNION ALL
SELECT 
  2 as level, public.calculate_xp_for_level(2) as cost UNION ALL
SELECT 
  3 as level, public.calculate_xp_for_level(3) as cost;
