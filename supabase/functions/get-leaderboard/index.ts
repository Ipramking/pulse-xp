// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { startOfWeek, endOfWeek } from "https://esm.sh/date-fns@3.6.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type Entry = {
  userId: string;
  displayName: string;
  avatarUrl?: string;
  weeklyXp: number;
  workoutCount: number;
  currentStreak: number;
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    // Admin client WITHOUT user auth header - bypasses RLS for fetching all profiles
    const supabaseAdmin = createClient(supabaseUrl, serviceKey);

    // Separate client to validate the user's JWT token
    const supabaseAuth = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    // Validate user (must be authenticated)
    const { data: userData, error: userError } = await supabaseAuth.auth.getUser();
    if (userError || !userData?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = (await req.json().catch(() => ({}))) as {
      scope?: "global" | "friends";
      lookupUserIds?: string[];
    };
    const scope = body.scope ?? "global";
    // Caller-supplied; cap and sanitise so a huge list can't be used to blow up the query
    const lookupUserIds = (Array.isArray(body.lookupUserIds) ? body.lookupUserIds : [])
      .filter((id): id is string => typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id))
      .slice(0, 100);

    const viewerId = userData.user.id;

    // Combine lookupUserIds with viewerId and friends if needed
    const essentialUserIds = new Set<string>([viewerId, ...lookupUserIds]);

    // Determine which users are included in the basic list
    let includedUserIds: string[] | null = null;
    if (scope === "friends") {
      const { data: friendships, error: friendsError } = await supabaseAdmin
        .from("friends")
        .select("user_id, friend_id")
        .eq("status", "accepted")
        .or(`user_id.eq.${viewerId},friend_id.eq.${viewerId}`);

      if (friendsError) throw friendsError;

      const ids = new Set<string>([viewerId]);
      (friendships ?? []).forEach((f: any) => {
        ids.add(f.user_id);
        ids.add(f.friend_id);
      });
      includedUserIds = Array.from(ids);
    }

    // Fetch all profiles (admin client bypasses RLS)
    // We increase the limit to 1000 to get a better "general" ranking
    const profilesQuery = supabaseAdmin
      .from("profiles")
      .select("user_id, display_name, avatar_url")
      .order("created_at", { ascending: false })
      .limit(1000);

    const { data: profiles, error: profilesError } = includedUserIds
      ? await profilesQuery.in("user_id", [...new Set([...includedUserIds, ...lookupUserIds])])
      : await profilesQuery;

    if (profilesError) throw profilesError;

    const userIds = (profiles ?? []).map((p: any) => p.user_id);

    // Week range (Monday-start)
    const now = new Date();
    const weekStart = startOfWeek(now, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(now, { weekStartsOn: 1 });

    const { data: workoutHistory, error: whError } = await supabaseAdmin
      .from("workout_history")
      .select("user_id, xp_earned")
      .in("user_id", userIds)
      .gte("completed_at", weekStart.toISOString())
      .lte("completed_at", weekEnd.toISOString());

    if (whError) throw whError;

    const stats = new Map<string, { weeklyXp: number; workoutCount: number }>();
    (workoutHistory ?? []).forEach((wh: any) => {
      const existing = stats.get(wh.user_id) || { weeklyXp: 0, workoutCount: 0 };
      stats.set(wh.user_id, {
        weeklyXp: existing.weeklyXp + (wh.xp_earned ?? 0),
        workoutCount: existing.workoutCount + 1,
      });
    });

    const { data: streaks, error: streakError } = await supabaseAdmin
      .from("user_streaks")
      .select("user_id, current_streak")
      .in("user_id", userIds);

    if (streakError) throw streakError;

    const streakMap = new Map((streaks ?? []).map((s: any) => [s.user_id, s.current_streak ?? 0]));

    const entries: Entry[] = (profiles ?? []).map((p: any) => {
      const s = stats.get(p.user_id) || { weeklyXp: 0, workoutCount: 0 };
      return {
        userId: p.user_id,
        displayName: p.display_name || "Unknown User",
        avatarUrl: p.avatar_url ?? undefined,
        weeklyXp: s.weeklyXp,
        workoutCount: s.workoutCount,
        currentStreak: streakMap.get(p.user_id) ?? 0,
      };
    });

    // Sort by weekly xp desc, then workouts desc
    entries.sort((a, b) => {
      if (b.weeklyXp !== a.weeklyXp) return b.weeklyXp - a.weeklyXp;
      if (b.workoutCount !== a.workoutCount) return b.workoutCount - a.workoutCount;
      return a.displayName.localeCompare(b.displayName);
    });

    // Create a map for quick rank lookup
    const userRanks: Record<string, number> = {};
    entries.forEach((e, index) => {
      userRanks[e.userId] = index + 1;
    });

    // Find the current user's rank in the full list
    const currentUserFullRank = userRanks[viewerId] || 0;

    // Get top 100 entries
    const top100 = entries.slice(0, 100);

    // If the current user is not in top 100, append them
    const currentUserInTop100 = top100.some((e) => e.userId === viewerId);
    if (!currentUserInTop100 && currentUserFullRank > 0) {
      const currentUserEntry = entries.find((e) => e.userId === viewerId);
      if (currentUserEntry) {
        top100.push(currentUserEntry);
      }
    }

    console.log(`Leaderboard: ${entries.length} total users, returning top ${top100.length}, viewer rank: ${currentUserFullRank}`);

    return new Response(
      JSON.stringify({
        entries: top100,
        viewerId,
        totalUsers: entries.length,
        viewerRank: currentUserFullRank,
        userRanks // Return the lookup map
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    console.error("Error in get-leaderboard:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
