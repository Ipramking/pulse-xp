-- Diagnose Display Name Issue
-- Run this to see what's stored in auth.users vs profiles

-- Check what's in auth.users metadata
SELECT 
  id,
  email,
  raw_user_meta_data->>'display_name' as metadata_display_name,
  raw_user_meta_data
FROM auth.users
ORDER BY created_at DESC;

-- Check what's in profiles
SELECT 
  user_id,
  display_name,
  created_at
FROM public.profiles
ORDER BY created_at DESC;

-- Check if they match
SELECT 
  u.email,
  u.raw_user_meta_data->>'display_name' as auth_name,
  p.display_name as profile_name,
  CASE 
    WHEN p.display_name IS NULL OR p.display_name = '' THEN 'MISSING'
    ELSE 'OK'
  END as status
FROM auth.users u
LEFT JOIN public.profiles p ON u.id = p.user_id
ORDER BY u.created_at DESC;
