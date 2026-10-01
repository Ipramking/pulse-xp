-- Global (all users) daily AI call counter. Per-user rate limits alone can't
-- protect a shared Gemini project quota: 1000 users each under their own
-- limit can still exhaust the key together. ai_budget_take() increments
-- today's counter only while it is under p_cap, in one atomic statement, and
-- reports whether the call may proceed.
create table if not exists public.ai_usage_daily (
  day date primary key,
  calls integer not null default 0
);
alter table public.ai_usage_daily enable row level security;
-- No policies: only the service role (edge functions) touches this table.

create or replace function public.ai_budget_take(p_cap integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_calls integer;
begin
  insert into public.ai_usage_daily (day, calls)
  values (current_date, 1)
  on conflict (day) do update
    set calls = public.ai_usage_daily.calls + 1
    where public.ai_usage_daily.calls < p_cap
  returning calls into v_calls;

  -- v_calls is null when the conflict branch's WHERE blocked the update,
  -- i.e. the day's budget is already used up.
  return v_calls is not null;
end;
$$;

revoke all on function public.ai_budget_take(integer) from public, anon, authenticated;
grant execute on function public.ai_budget_take(integer) to service_role;
