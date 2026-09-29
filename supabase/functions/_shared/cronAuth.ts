// Guards scheduler-only endpoints (no end-user JWT — these are meant to be
// invoked by a cron trigger, not by the app). Requires
// `Authorization: Bearer <CRON_SECRET>` to match the CRON_SECRET function
// secret. These functions also have verify_jwt=false in config.toml, since a
// cron caller has no user session to present as a JWT.
export function isAuthorizedCronRequest(req: Request): boolean {
  const expected = Deno.env.get("CRON_SECRET");
  if (!expected) return false; // fail closed if the secret isn't configured

  const authHeader = req.headers.get("Authorization") ?? "";
  const provided = authHeader.replace(/^Bearer\s+/i, "");
  return timingSafeEqual(provided, expected);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
