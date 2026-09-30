// @ts-nocheck
// Everything admin-facing for SSS goes through here (service role) - the
// client never touches admin_users, sss_grants, or another user's
// user_progression row directly. Caller identity comes from their own JWT,
// re-verified against admin_users server-side on every call regardless of
// what the client-side route guard already checked.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user: caller } } = await callerClient.auth.getUser();
    if (!caller) {
      return new Response(JSON.stringify({ error: "UNAUTHORIZED" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const { data: adminRow } = await admin
      .from("admin_users")
      .select("user_id")
      .eq("user_id", caller.id)
      .maybeSingle();
    if (!adminRow) {
      return new Response(JSON.stringify({ error: "FORBIDDEN" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const { action } = body;

    if (action === "search_users") {
      const query = (body.query ?? "").trim();
      if (!query) {
        return new Response(JSON.stringify({ users: [] }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const { data: profiles, error } = await admin
        .from("profiles")
        .select("user_id, display_name, avatar_url")
        .ilike("display_name", `%${query}%`)
        .limit(20);
      if (error) throw error;

      const userIds = (profiles ?? []).map((p) => p.user_id);
      const { data: progressions } = userIds.length
        ? await admin.from("user_progression").select("user_id, current_level, special_rank").in("user_id", userIds)
        : { data: [] };
      const progMap = new Map((progressions ?? []).map((p) => [p.user_id, p]));

      const users = (profiles ?? []).map((p) => ({
        userId: p.user_id,
        displayName: p.display_name,
        avatarUrl: p.avatar_url,
        currentLevel: progMap.get(p.user_id)?.current_level ?? 1,
        specialRank: progMap.get(p.user_id)?.special_rank ?? null,
      }));

      return new Response(JSON.stringify({ users }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "grant" || action === "revoke") {
      const { userId, reason } = body;
      if (!userId || typeof userId !== "string") {
        return new Response(JSON.stringify({ error: "MISSING_USER_ID" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const newRank = action === "grant" ? "SSS" : null;
      const { error: updateError } = await admin
        .from("user_progression")
        .update({ special_rank: newRank })
        .eq("user_id", userId);
      if (updateError) throw updateError;

      const { error: auditError } = await admin.from("sss_grants").insert({
        user_id: userId,
        granted_by: caller.id,
        action,
        reason: reason || null,
      });
      if (auditError) throw auditError;

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "list_audit") {
      const { data: grants, error } = await admin
        .from("sss_grants")
        .select("id, user_id, granted_by, action, reason, created_at")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;

      const ids = [...new Set((grants ?? []).flatMap((g) => [g.user_id, g.granted_by]))];
      const { data: profiles } = ids.length
        ? await admin.from("profiles").select("user_id, display_name").in("user_id", ids)
        : { data: [] };
      const nameMap = new Map((profiles ?? []).map((p) => [p.user_id, p.display_name]));

      const audit = (grants ?? []).map((g) => ({
        ...g,
        userDisplayName: nameMap.get(g.user_id) ?? "Unknown",
        grantedByDisplayName: nameMap.get(g.granted_by) ?? "Unknown",
      }));

      return new Response(JSON.stringify({ audit }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "UNKNOWN_ACTION" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("admin-manage-sss error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
