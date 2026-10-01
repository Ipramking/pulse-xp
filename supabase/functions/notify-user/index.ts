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
    const { type, friendshipId, challengeId, inviteeIds } = body;

    const serviceClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const rateLimit = await checkRateLimit(serviceClient, caller.id, "notify-user", 30, 60);
    if (!rateLimit.allowed) {
      return new Response(JSON.stringify({ error: "RATE_LIMIT" }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let targetUserIds: string[] = [];
    let title: string;
    let notifBody: string;
    let url: string;

    if (type === "challenge_invite") {
      const { data: challenge } = await serviceClient
        .from("challenges")
        .select("id, title, creator_id")
        .eq("id", challengeId)
        .maybeSingle();

      if (!challenge || challenge.creator_id !== caller.id) {
        return new Response(JSON.stringify({ error: "INVALID_REQUEST" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // One invite push per gate per window, so the creator can't re-call to
      // re-notify the same people.
      const dedupe = await checkRateLimit(serviceClient, caller.id, `notify-invite-${challengeId}`, 1, 10);
      if (!dedupe.allowed) {
        return new Response(JSON.stringify({ sent: 0, reason: "already_notified" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Only the exact people the creator invited - and only if they really
      // were just added to this gate. Anyone who merely self-joined a public
      // gate in the same window is never in `inviteeIds`, so isn't pinged.
      const invitees: string[] = Array.isArray(inviteeIds)
        ? inviteeIds.filter((id) => typeof id === "string" && id !== caller.id).slice(0, 20)
        : [];
      const since = new Date(Date.now() - 5 * 60 * 1000).toISOString();
      const { data: recent } = invitees.length
        ? await serviceClient
            .from("challenge_participants")
            .select("user_id")
            .eq("challenge_id", challengeId)
            .in("user_id", invitees)
            .gte("joined_at", since)
        : { data: [] };

      targetUserIds = (recent ?? []).map((r) => r.user_id);

      const { data: inviter } = await serviceClient
        .from("profiles")
        .select("display_name")
        .eq("user_id", caller.id)
        .maybeSingle();

      title = "You've been invited to a Gate";
      notifBody = `${inviter?.display_name || "A friend"} invited you to "${challenge.title}"`;
      url = "/social";
    } else if (type === "friend_request") {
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

      targetUserIds = [friendship.friend_id];
      title = "New friend request";
      notifBody = `${callerProfile?.display_name || "Someone"} wants to be your friend`;
      url = "/social";
    } else {
      return new Response(JSON.stringify({ error: "UNKNOWN_TYPE" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (targetUserIds.length === 0) {
      return new Response(JSON.stringify({ sent: 0, reason: "no_recipients" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: subs } = await serviceClient
      .from("push_subscriptions")
      .select("id, endpoint")
      .in("user_id", targetUserIds)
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
