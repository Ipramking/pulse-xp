-- Gives back a slot taken by ai_budget_take() when the call produced nothing
-- (every key failed). Floors at zero so a stray refund can never go negative.
create or replace function public.ai_budget_refund()
returns void
language sql
security definer
set search_path = public
as $$
  update public.ai_usage_daily
  set calls = greatest(calls - 1, 0)
  where day = current_date;
$$;

revoke all on function public.ai_budget_refund() from public, anon, authenticated;
grant execute on function public.ai_budget_refund() to service_role;
