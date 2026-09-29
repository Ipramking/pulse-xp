// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getServiceAccountFromEnv, sendFcmNotification } from "../_shared/fcm.ts";
import { isAuthorizedCronRequest } from "../_shared/cronAuth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Helper to get local hour for a timezone
function getLocalHour(timezone: string): number {
  try {
    const date = new Date();
    const options: Intl.DateTimeFormatOptions = {
      hour: 'numeric',
      hour12: false,
      timeZone: timezone,
    };
    const formatter = new Intl.DateTimeFormat('en-US', options);
    const hourStr = formatter.format(date);
    return parseInt(hourStr, 10);
  } catch {
    // Fallback to UTC if timezone is invalid
    return new Date().getUTCHours();
  }
}

// Helper to get local day of week (0 = Sunday, 1 = Monday, etc.)
function getLocalDayOfWeek(timezone: string): number {
  try {
    const date = new Date();
    const options: Intl.DateTimeFormatOptions = {
      weekday: 'short',
      timeZone: timezone,
    };
    const formatter = new Intl.DateTimeFormat('en-US', options);
    const dayStr = formatter.format(date);
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return days.indexOf(dayStr);
  } catch {
    return new Date().getDay();
  }
}

// Determine notification type based on local hour
function getNotificationType(hour: number): string | null {
  // Morning: 6 AM
  if (hour === 6) return 'morning';
  // Afternoon: 12 PM
  if (hour === 12) return 'afternoon';
  // Evening: 6 PM
  if (hour === 18) return 'evening';
  return null;
}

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
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const vapidPublicKey = Deno.env.get("VAPID_PUBLIC_KEY")!;
    const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY")!;

    if (!vapidPublicKey || !vapidPrivateKey) {
      throw new Error("VAPID keys not configured");
    }

    const supabase = createClient(supabaseUrl, supabaseKey);
    const fcmServiceAccount = getServiceAccountFromEnv();

    // Fetch all push subscriptions
    const { data: subscriptions, error: subError } = await supabase
      .from("push_subscriptions")
      .select(`
        id,
        user_id,
        endpoint,
        p256dh,
        auth,
        platform
      `);

    if (subError) {
      console.error("Error fetching subscriptions:", subError);
      throw subError;
    }

    if (!subscriptions || subscriptions.length === 0) {
      console.log("No push subscriptions found");
      return new Response(JSON.stringify({ sent: 0, message: "No subscriptions" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch profiles for all subscribed users
    const userIds = subscriptions.map(s => s.user_id);
    const { data: profiles, error: profileError } = await supabase
      .from("profiles")
      .select("user_id, preferred_days, timezone")
      .in("user_id", userIds);

    if (profileError) {
      console.error("Error fetching profiles:", profileError);
      throw profileError;
    }

    // Create a map of user_id to profile
    const profileMap = new Map(profiles?.map(p => [p.user_id, p]) || []);

    let sent = 0;
    let failed = 0;
    let skipped = 0;

    for (const sub of subscriptions) {
      const profile = profileMap.get(sub.user_id);
      const timezone = profile?.timezone || 'UTC';
      const preferredDays = profile?.preferred_days || [1, 2, 3, 4, 5]; // Default weekdays

      // Get local time for this user
      const localHour = getLocalHour(timezone);
      const localDayOfWeek = getLocalDayOfWeek(timezone);

      // Check if this is a notification time for this user
      const notificationType = getNotificationType(localHour);
      if (!notificationType) {
        console.log(`User ${sub.user_id}: Not notification time (hour: ${localHour}, tz: ${timezone})`);
        skipped++;
        continue;
      }

      // Check if today is a workout day for this user
      const isWorkoutDay = preferredDays.includes(localDayOfWeek);

      // Craft the notification message
      let title: string;
      let body: string;

      if (isWorkoutDay) {
        switch (notificationType) {
          case 'morning':
            title = "🌅 Good Morning!";
            body = "Start your day strong with a morning workout!";
            break;
          case 'afternoon':
            title = "☀️ Afternoon Energy";
            body = "Time for your midday workout boost!";
            break;
          case 'evening':
            title = "🌙 Evening Session";
            body = "Wind down with your evening workout!";
            break;
          default:
            title = "💪 Workout Time";
            body = "Your workout is waiting for you!";
        }
      } else {
        // Rest day - only send one reminder in the morning
        if (notificationType !== 'morning') {
          skipped++;
          continue;
        }
        title = "😴 Rest Day";
        body = "Today is your rest day. Recover and come back stronger!";
      }

      if (sub.platform === "android") {
        if (!fcmServiceAccount) {
          console.log(`Skipping Android push for ${sub.user_id}: FCM not configured`);
          skipped++;
          continue;
        }
        try {
          const result = await sendFcmNotification(fcmServiceAccount, sub.endpoint, { title, body }, { url: "/" });
          if (result.ok) {
            sent++;
            console.log(`FCM notification sent to user ${sub.user_id} (${notificationType}, tz: ${timezone})`);
          } else if (result.invalid) {
            await supabase.from("push_subscriptions").delete().eq("id", sub.id);
            console.log(`Removed dead FCM token for user ${sub.user_id}`);
            failed++;
          } else {
            console.error(`FCM send failed for ${sub.user_id}: ${result.error}`);
            failed++;
          }
        } catch (pushError) {
          console.error(`Error sending FCM push to ${sub.user_id}:`, pushError);
          failed++;
        }
        continue;
      }

      const payload = JSON.stringify({
        title,
        body,
        icon: "/pwa-192.png",
        badge: "/pwa-192.png",
        data: { url: "/" },
      });

      try {
        const response = await fetch(sub.endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "TTL": "86400",
          },
          body: payload,
        });

        if (response.ok || response.status === 201) {
          sent++;
          console.log(`Notification sent to user ${sub.user_id} (${notificationType}, tz: ${timezone})`);
        } else if (response.status === 410 || response.status === 404) {
          // Subscription expired or invalid, remove it
          await supabase.from("push_subscriptions").delete().eq("id", sub.id);
          console.log(`Removed expired subscription for user ${sub.user_id}`);
          failed++;
        } else {
          console.error(`Failed to send notification: ${response.status}`);
          failed++;
        }
      } catch (pushError) {
        console.error(`Error sending push to ${sub.user_id}:`, pushError);
        failed++;
      }
    }

    console.log(`Notification job complete: ${sent} sent, ${failed} failed, ${skipped} skipped`);

    return new Response(
      JSON.stringify({ sent, failed, skipped, total: subscriptions.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in send-notification:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});