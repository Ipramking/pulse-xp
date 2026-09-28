-- Fix Missing Display Names - Enhanced Version
-- This script handles multiple scenarios

-- STEP 1: Try to backfill from auth metadata (if it exists)
UPDATE public.profiles
SET display_name = COALESCE(
  (SELECT raw_user_meta_data->>'display_name' 
   FROM auth.users 
   WHERE auth.users.id = profiles.user_id),
  display_name -- Keep existing if metadata is empty
)
WHERE display_name IS NULL OR display_name = '';

-- STEP 2: For any still missing, set a default based on email
UPDATE public.profiles
SET display_name = SPLIT_PART(
  (SELECT email FROM auth.users WHERE auth.users.id = profiles.user_id),
  '@',
  1
)
WHERE display_name IS NULL OR display_name = '';

-- STEP 3: Verify the results
SELECT 
  u.email,
  p.display_name,
  CASE 
    WHEN p.display_name IS NULL OR p.display_name = '' THEN '❌ STILL MISSING'
    ELSE '✅ FIXED'
  END as status
FROM auth.users u
LEFT JOIN public.profiles p ON u.id = p.user_id
ORDER BY u.created_at DESC;

-- OPTIONAL: If you want to manually set specific names, uncomment and edit:
-- UPDATE public.profiles 
-- SET display_name = 'Ifrenzy' 
-- WHERE user_id = (SELECT id FROM auth.users WHERE email = 'inisecondshop@gmail.com');

-- UPDATE public.profiles 
-- SET display_name = 'inisec' 
-- WHERE user_id = (SELECT id FROM auth.users WHERE email = 'your-second-email@example.com');
