-- Per-user rate limiting for the paid-API-backed edge functions
-- (generate-workout, analyze-food both call Gemini). Only the service role
-- touches this table directly from edge functions, so RLS just denies
-- everyone else by default (no policies needed beyond enabling RLS).
CREATE TABLE public.api_rate_limits (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  endpoint TEXT NOT NULL,
  window_start TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  request_count INTEGER NOT NULL DEFAULT 1,
  UNIQUE (user_id, endpoint)
);

ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;
