// Simple per-user, per-endpoint sliding-window rate limit backed by
// api_rate_limits. Uses the caller's service-role client so it can read/write
// across users (RLS denies everyone else on that table by default).

interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds?: number;
}

export async function checkRateLimit(
  // deno-lint-ignore no-explicit-any
  supabaseAdmin: any,
  userId: string,
  endpoint: string,
  limit: number,
  windowMinutes: number
): Promise<RateLimitResult> {
  const now = new Date();
  const windowMs = windowMinutes * 60 * 1000;

  const { data: existing } = await supabaseAdmin
    .from("api_rate_limits")
    .select("window_start, request_count")
    .eq("user_id", userId)
    .eq("endpoint", endpoint)
    .maybeSingle();

  if (!existing) {
    await supabaseAdmin.from("api_rate_limits").insert({ user_id: userId, endpoint, window_start: now.toISOString(), request_count: 1 });
    return { allowed: true };
  }

  const windowStart = new Date(existing.window_start);
  const windowExpired = now.getTime() - windowStart.getTime() > windowMs;

  if (windowExpired) {
    await supabaseAdmin
      .from("api_rate_limits")
      .update({ window_start: now.toISOString(), request_count: 1 })
      .eq("user_id", userId)
      .eq("endpoint", endpoint);
    return { allowed: true };
  }

  if (existing.request_count >= limit) {
    const retryAfterSeconds = Math.ceil((windowStart.getTime() + windowMs - now.getTime()) / 1000);
    return { allowed: false, retryAfterSeconds };
  }

  await supabaseAdmin
    .from("api_rate_limits")
    .update({ request_count: existing.request_count + 1 })
    .eq("user_id", userId)
    .eq("endpoint", endpoint);
  return { allowed: true };
}
