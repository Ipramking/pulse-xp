// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { checkRateLimit } from "../_shared/rateLimit.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

// Remove every object under <bucket>/<userId>/ (paged; a user can have many food photos).
async function purgeFolder(admin: any, bucket: string, userId: string) {
  for (let guard = 0; guard < 50; guard++) {
    const { data, error } = await admin.storage.from(bucket).list(userId, { limit: 1000 });
    if (error || !data || data.length === 0) return;
    const paths = data.filter((o: any) => o.name).map((o: any) => `${userId}/${o.name}`);
    if (paths.length === 0) return;
    const { error: rmError } = await admin.storage.from(bucket).remove(paths);
    if (rmError) return;
    if (data.length < 1000) return;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const authHeader = req.headers.get("Authorization") ?? "";

    const admin = createClient(supabaseUrl, serviceKey);
    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });

    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData?.user) return json({ error: "UNAUTHORIZED" }, 401);
    const user = userData.user;

    const body = await req.json().catch(() => ({}));
    const password = typeof body.password === "string" ? body.password : "";
    if (body.confirm !== "DELETE" || !password || !user.email) return json({ error: "CONFIRMATION_REQUIRED" }, 400);

    // Deletion is irreversible and a stolen session token must not be enough:
    // require the password again. Attempts are rate-limited either way.
    const rl = await checkRateLimit(admin, user.id, "delete-account", 5, 60);
    if (!rl.allowed) return json({ error: "RATE_LIMIT" }, 429);

    const verifier = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error: pwError } = await verifier.auth.signInWithPassword({ email: user.email, password });
    if (pwError) return json({ error: "WRONG_PASSWORD" }, 403);

    // 1. Database rows (ordered; throws if anything is left referencing the user)
    const { error: dataError } = await admin.rpc("delete_account_data", { p_user_id: user.id });
    if (dataError) {
      console.error("delete_account_data failed:", dataError);
      return json({ error: "DELETE_FAILED" }, 500);
    }

    // 2. Uploaded files (best effort: rows are already gone, so a failure here
    //    only leaves orphaned files, never someone's visible data)
    try {
      await purgeFolder(admin, "avatars", user.id);
      await purgeFolder(admin, "food-photos", user.id);
    } catch (e) {
      console.error("storage purge failed:", e);
    }

    // 3. The login itself
    const { error: authDeleteError } = await admin.auth.admin.deleteUser(user.id);
    if (authDeleteError) {
      console.error("auth deleteUser failed:", authDeleteError);
      return json({ error: "DELETE_FAILED" }, 500);
    }

    return json({ deleted: true });
  } catch (e) {
    console.error("delete-account error:", e);
    return json({ error: "DELETE_FAILED" }, 500);
  }
});
