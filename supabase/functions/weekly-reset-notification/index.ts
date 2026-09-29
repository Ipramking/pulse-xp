// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getServiceAccountFromEnv, sendFcmNotification } from "../_shared/fcm.ts";
import { isAuthorizedCronRequest } from "../_shared/cronAuth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Scheduler-only endpoint - not meant to be called by end users.
  if (!isAuthorizedCronRequest(req)) {
    return new Response(JSON.stringify({ error: "UNAUTHORIZED" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const vapidPublicKey = Deno.env.get("VAPID_PUBLIC_KEY");
    const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY");

    const supabaseAdmin = createClient(supabaseUrl, serviceKey);

    // Get start of current week (Monday)
    const now = new Date();
    const dayOfWeek = now.getUTCDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const weekStart = new Date(now);
    weekStart.setUTCDate(now.getUTCDate() + diffToMonday);
    weekStart.setUTCHours(0, 0, 0, 0);

    // Get previous week boundaries
    const prevWeekStart = new Date(weekStart);
    prevWeekStart.setUTCDate(weekStart.getUTCDate() - 7);
    const prevWeekEnd = new Date(weekStart);
    prevWeekEnd.setUTCMilliseconds(-1);

    console.log(`Weekly reset notification - Previous week: ${prevWeekStart.toISOString()} to ${prevWeekEnd.toISOString()}`);

    // Get top 3 from previous week
    const { data: workoutHistory, error: historyError } = await supabaseAdmin
      .from("workout_history")
      .select("user_id, xp_earned")
      .gte("completed_at", prevWeekStart.toISOString())
      .lte("completed_at", prevWeekEnd.toISOString());

    if (historyError) {
      console.error("Error fetching workout history:", historyError);
      throw historyError;
    }

    // Aggregate XP by user
    const xpByUser: Record<string, number> = {};
    for (const entry of workoutHistory || []) {
      if (entry.user_id) {
        xpByUser[entry.user_id] = (xpByUser[entry.user_id] || 0) + (entry.xp_earned || 0);
      }
    }

    // Sort by XP and get top 3
    const topUsers = Object.entries(xpByUser)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3);

    // Get display names for top 3
    const topUserIds = topUsers.map(([id]) => id);
    let topUserNames: Record<string, string> = {};

    if (topUserIds.length > 0) {
      const { data: profiles } = await supabaseAdmin
        .from("profiles")
        .select("user_id, display_name")
        .in("user_id", topUserIds);

      if (profiles) {
        for (const p of profiles) {
          topUserNames[p.user_id] = p.display_name || "Anonymous";
        }
      }
    }

    // Build notification message
    let message = "🏆 Weekly leaderboard has reset! ";
    if (topUsers.length > 0) {
      const winner = topUserNames[topUsers[0][0]] || "Anonymous";
      message += `Last week's champion: ${winner} with ${topUsers[0][1]} XP! `;
    }
    message += "Start fresh and climb the ranks!";

    console.log("Notification message:", message);

    // Get all push subscriptions
    const { data: subscriptions, error: subError } = await supabaseAdmin
      .from("push_subscriptions")
      .select("*");

    if (subError) {
      console.error("Error fetching subscriptions:", subError);
      throw subError;
    }

    console.log(`Sending notifications to ${subscriptions?.length || 0} subscribers`);

    const fcmServiceAccount = getServiceAccountFromEnv();
    let sent = 0;
    let failed = 0;

    for (const sub of subscriptions || []) {
      if (sub.platform === "android") {
        if (!fcmServiceAccount) { failed++; continue; }
        try {
          const result = await sendFcmNotification(fcmServiceAccount, sub.endpoint, { title: "🏆 Leaderboard Reset", body: message });
          if (result.ok) sent++;
          else {
            if (result.invalid) await supabaseAdmin.from("push_subscriptions").delete().eq("id", sub.id);
            failed++;
          }
        } catch {
          failed++;
        }
        continue;
      }

      try {
        const response = await fetch(sub.endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", "TTL": "86400" },
          body: JSON.stringify({ title: "🏆 Leaderboard Reset", body: message, icon: "/pwa-192.png", badge: "/pwa-192.png", data: { url: "/" } }),
        });
        if (response.ok || response.status === 201) sent++;
        else {
          if (response.status === 410 || response.status === 404) {
            await supabaseAdmin.from("push_subscriptions").delete().eq("id", sub.id);
          }
          failed++;
        }
      } catch {
        failed++;
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message,
        topThree: topUsers.map(([userId, xp], index) => ({
          rank: index + 1,
          displayName: topUserNames[userId] || "Anonymous",
          xp,
        })),
        sent,
        failed,
        subscriberCount: subscriptions?.length || 0,
        weekStart: weekStart.toISOString(),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in weekly-reset-notification:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
