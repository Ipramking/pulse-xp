-- Fix Display Name Not Saving on Signup
-- Run this to update the handle_new_user trigger

CREATE OR REPLACE FUNCTION public.handle_new_user() 
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (user_id, display_name) 
  VALUES (
    new.id, 
    COALESCE(new.raw_user_meta_data->>'display_name', '')
  );
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
