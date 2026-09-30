// @ts-nocheck
// Sends a single push notification for a real-time social event (friend
// request, for now). Unlike send-notification (a cron-only batch job over
// every subscriber), this is called directly by an authenticated end user
// right after they trigger the event - so every payload is re-verified
// server-side against the actual row it claims to be about, rather than
// trusted as free-form input.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getServiceAccountFromEnv, sendFcmNotification } from "../_shared/fcm.ts";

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

    // Client scoped to the caller's own JWT, so RLS + auth.getUser() reflect
    // who actually called this, not whatever the request body claims.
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

    const body = await req.json();
    const { type, friendshipId } = body;

    const serviceClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    let targetUserId: string;
    let title: string;
    let notifBody: string;
    let url: string;

    if (type === "friend_request") {
      const { data: friendship, error } = await serviceClient
        .from("friends")
        .select("user_id, friend_id, status")
        .eq("id", friendshipId)
        .single();

      if (error || !friendship || friendship.user_id !== caller.id || friendship.status !== "pending") {
        return new Response(JSON.stringify({ error: "INVALID_REQUEST" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: callerProfile } = await serviceClient
        .from("profiles")
        .select("display_name")
        .eq("user_id", caller.id)
        .maybeSingle();

      targetUserId = friendship.friend_id;
      title = "New friend request";
      notifBody = `${callerProfile?.display_name || "Someone"} wants to be your friend`;
      url = "/social";
    } else {
      return new Response(JSON.stringify({ error: "UNKNOWN_TYPE" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: subs } = await serviceClient
      .from("push_subscriptions")
      .select("id, endpoint")
      .eq("user_id", targetUserId)
      .eq("platform", "android");

    if (!subs || subs.length === 0) {
      return new Response(JSON.stringify({ sent: 0, reason: "no_subscription" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const fcmServiceAccount = getServiceAccountFromEnv();
    if (!fcmServiceAccount) {
      return new Response(JSON.stringify({ sent: 0, reason: "fcm_not_configured" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let sent = 0;
    for (const sub of subs) {
      const result = await sendFcmNotification(fcmServiceAccount, sub.endpoint, { title, body: notifBody }, { url });
      if (result.ok) sent++;
      else if (result.invalid) await serviceClient.from("push_subscriptions").delete().eq("id", sub.id);
    }

    return new Response(JSON.stringify({ sent }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error in notify-user:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
