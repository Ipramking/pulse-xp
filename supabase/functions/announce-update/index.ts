// @ts-nocheck
// Push "a new version is out" to Android devices that are still behind.
// Operator-only (CRON_SECRET), run after publishing a release:
//   npm run announce-update -- 1.9.0
//
// Targeting: devices that report an older app_version, plus devices that report
// none (builds from before version tracking existed - exactly the ones that
// cannot show an in-app prompt). A device is nudged at most once per release.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getServiceAccountFromEnv, sendFcmNotification } from "../_shared/fcm.ts";
import { isAuthorizedCronRequest } from "../_shared/cronAuth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const SITE_HOST = "pulse-xp.vercel.app";

// "1.9.0" vs "1.10.0": numeric, not string, comparison
function cmp(a: string, b: string): number {
  const pa = a.split(".").map((n) => parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return 0;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (!isAuthorizedCronRequest(req)) return json({ error: "UNAUTHORIZED" }, 401);

  try {
    const body = await req.json().catch(() => ({}));
    const version = typeof body.version === "string" ? body.version : "";
    if (!/^\d+\.\d+\.\d+$/.test(version)) return json({ error: "version (x.y.z) required" }, 400);
    const dryRun = body.dryRun === true;
    const title = typeof body.title === "string" && body.title ? body.title.slice(0, 80) : "Pulse XP update available";
    const text =
      typeof body.body === "string" && body.body
        ? body.body.slice(0, 200)
        : `Version ${version} is out. Tap to update - older versions may stop earning XP.`;

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: subs, error } = await admin
      .from("push_subscriptions")
      .select("id, endpoint, app_version, update_notified_for")
      .eq("platform", "android");
    if (error) throw error;

    const tally = { total: subs?.length ?? 0, upToDate: 0, alreadyNotified: 0, sent: 0, failed: 0, removedInvalid: 0 };
    const targets = [];
    for (const s of subs ?? []) {
      if (s.app_version && cmp(s.app_version, version) >= 0) tally.upToDate++;
      else if (s.update_notified_for === version) tally.alreadyNotified++;
      else targets.push(s);
    }
    if (dryRun) return json({ dryRun: true, wouldSend: targets.length, ...tally });

    const sa = getServiceAccountFromEnv();
    if (!sa) return json({ error: "FCM_NOT_CONFIGURED" }, 500);

    for (const s of targets) {
      // Builds that report a version have the in-app /apk route and the safe
      // deep-link check. Builds that report none predate both: their tap handler
      // accepts any "/..." target, and "//host/path" is how it reaches an
      // external URL, which opens in the system browser where the APK download works.
      const url = s.app_version ? "/apk" : `//${SITE_HOST}/apk`;
      const result = await sendFcmNotification(sa, s.endpoint, { title, body: text }, { url });
      if (result.ok) {
        tally.sent++;
        await admin.from("push_subscriptions").update({ update_notified_for: version }).eq("id", s.id);
      } else if (result.invalid) {
        tally.removedInvalid++;
        await admin.from("push_subscriptions").delete().eq("id", s.id);
      } else {
        tally.failed++;
      }
    }
    return json(tally);
  } catch (e) {
    console.error("announce-update error:", e);
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});
