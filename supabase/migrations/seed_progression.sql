-- FORCE SEED USER PROGRESSION
-- Use this if the frontend fails to create the row automatically.

DO $$
DECLARE
  v_user_id UUID;
BEGIN
  -- Get the current authenticated user ID (works in Supabase SQL Editor if you run it while logged in context, 
  -- BUT often easier to just fetch the *most recent* user if we are single-user debugging)
  -- For safety, let's grab the ID from the auth.users table directly if there's only one or few.
  
  SELECT id INTO v_user_id FROM auth.users ORDER BY created_at DESC LIMIT 1;
  
  IF v_user_id IS NOT NULL THEN
    INSERT INTO public.user_progression (user_id, total_xp, current_level, xp_to_next_level)
    VALUES (v_user_id, 0, 1, 100)
    ON CONFLICT (user_id) DO NOTHING;
    
    RAISE NOTICE 'Seeded progression for user %', v_user_id;
  ELSE
    RAISE NOTICE 'No user found in auth.users';
  END IF;
END;
$$;
