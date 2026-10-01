// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { checkRateLimit } from "../_shared/rateLimit.ts";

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
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    // Admin client WITHOUT user auth header - bypasses RLS for searching all profiles
    const supabaseAdmin = createClient(supabaseUrl, serviceKey);

    // Separate client to validate the user's JWT token
    const supabaseAuth = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    // Validate user with auth client
    const { data: userData, error: userError } = await supabaseAuth.auth.getUser();
    if (userError || !userData?.user) {
      console.log("Unauthorized request to search-users");
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const rl = await checkRateLimit(supabaseAdmin, userData.user.id, "search-users", 60, 1);
    if (!rl.allowed) {
      return new Response(JSON.stringify({ error: "RATE_LIMIT" }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json", "Retry-After": String(rl.retryAfterSeconds ?? 60) },
      });
    }

    const body = (await req.json().catch(() => ({}))) as { query?: string; limit?: number };
    const query = (body.query ?? "").trim();
    const limit = Math.min(Math.max(body.limit ?? 10, 1), 20);

    if (query.length < 2) {
      return new Response(JSON.stringify({ users: [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log(`Searching users for query: "${query}" by user: ${userData.user.id}`);

    // Use admin client to bypass RLS and search all profiles
    const { data: users, error } = await supabaseAdmin
      .from("profiles")
      .select("user_id, display_name, avatar_url")
      // Escape LIKE wildcards so "%" / "_" in the query match literally
      .ilike("display_name", `%${query.replace(/[\\%_]/g, "\\$&")}%`)
      .neq("user_id", userData.user.id)
      .order("display_name", { ascending: true })
      .limit(limit);

    if (error) {
      console.error("Error searching users:", error);
      throw error;
    }

    console.log(`Found ${users?.length ?? 0} users matching "${query}"`);

    return new Response(JSON.stringify({ users: users ?? [] }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error in search-users:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
