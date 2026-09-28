
-- Search for profile with display_name 'ifrenzy'
SELECT * FROM public.profiles WHERE display_name ILIKE '%ifrenzy%';

-- Also check for any profiles created in the last hour
SELECT * FROM public.profiles WHERE created_at > now() - interval '1 hour';
