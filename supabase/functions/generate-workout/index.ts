// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { checkRateLimit } from "../_shared/rateLimit.ts";
import { buildPersonalizationContext } from "../_shared/personalization.ts";
import { callGemini } from "../_shared/gemini.ts";
import { buildPerformanceContext } from "../_shared/performance.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Identify the caller from their JWT — never trust a userId from the body
    const authHeader = req.headers.get("Authorization") ?? "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "UNAUTHORIZED" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAdmin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const rateLimit = await checkRateLimit(supabaseAdmin, user.id, "generate-workout", 20, 60);
    if (!rateLimit.allowed) {
      return new Response(JSON.stringify({ error: "RATE_LIMIT", retryAfterSeconds: rateLimit.retryAfterSeconds }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { timeSlot = "morning", preferences, allowedExercises } = await req.json();

    // Profile comes from the DB (RLS-scoped to the caller), not the request body
    const { data: profile } = await supabase
      .from("profiles")
      .select("fitness_level, workout_goal, workout_location, goals, equipment, starting_rank_preference, gender")
      .eq("user_id", user.id)
      .maybeSingle();

    // What they actually lifted/repped recently (self-logged during workouts)
    let performanceBlock = "";
    try {
      const since = new Date(Date.now() - 90 * 86_400_000).toISOString();
      const { data: logs } = await supabase
        .from("set_logs")
        .select("exercise_name, reps, weight_kg, created_at")
        .eq("user_id", user.id)
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(300);
      performanceBlock = buildPerformanceContext(logs ?? []);
    } catch (e) {
      console.error("performance context failed (continuing without it):", e);
    }

    const intensity = preferences?.intensity || (timeSlot === "morning" ? "light" : "balanced");
    const duration = preferences?.duration || (timeSlot === "morning" ? 15 : 30);
    const focus = preferences?.focus || "full_body";
    const mood = preferences?.mood || "neutral";

    const { level, goal, location, contextBlock } = buildPersonalizationContext(profile, { focus });

    let moodContext = "";
    if (mood === "tired") moodContext = "User is TIRED. Reduce volume, focus on movement quality over intensity.";
    if (mood === "stressed") moodContext = "User is STRESSED. Focus on rhythmic movement, stress relief, and breathing.";
    if (mood === "energetic") moodContext = "User is ENERGETIC. Push the limits! High intensity allowed.";

    let intensityContext = "";
    if (intensity === "light") intensityContext = "INTENSITY: LIGHT. Low impact, steady state, or mobility focus. RPE 3-4/10.";
    if (intensity === "hard") intensityContext = "INTENSITY: HARD. High volume, supersets, or HIIT. RPE 8-9/10.";
    if (intensity === "balanced") intensityContext = "INTENSITY: MODERATE. Standard sets, good recovery. RPE 6-7/10.";

    const exerciseListStr = Array.isArray(allowedExercises) && allowedExercises.length > 0
      ? allowedExercises.join(", ")
      : "Push Up, Squat, Lunge, Plank, Jumping Jack, Mountain Climber, Glute Bridge, Crunch, High Knees, Wall Sit";

    const systemPrompt = `
You are an expert fitness coach. Generate a JSON workout based on:
Profile: Level=${level}, Goal=${goal}, Focus=${focus}.
Context: TimeSlot=${timeSlot}, Duration=${duration}min.
Preferences: ${intensityContext}
Mood Adjustment: ${moodContext}
${contextBlock}
${performanceBlock}

CRITICAL RULES:
1. "difficulty": "beginner", "intermediate", "advanced".
2. "rest": ${intensity === "hard" ? "30s-45s" : intensity === "light" ? "60s-90s" : "60s"}.
3. "exercises": Generate exercises to fill ${duration} minutes. EVERY exercise MUST have "sets" (number) and "reps": a number for counted movements, or a string like "30s" for timed holds (planks, yoga poses, stretches). Never omit "reps" or leave it null.
4. **INSTRUCTIONS**: Must be DETAILED. 3-4 steps. Numbered lines separated by \\n. NOT just "Do the exercise".
5. **BENEFITS**: You MUST provide a "benefits" field. Explain 1 specific physiological benefit.
6. **EQUIPMENT**: Follow the equipment rules given above exactly - do not assume bodyweight-only or full gym access beyond what was stated there.
7. **EXERCISE NAMES — MOST IMPORTANT RULE**: You MUST use exercise names EXACTLY as they appear in this allowed list. Do NOT invent new names, do NOT use variations not in this list.
   ALLOWED EXERCISES: ${exerciseListStr}

RETURN STRICT JSON ONLY:
{
  "title": "Creative Title",
  "description": "Inspiring description",
  "duration_minutes": ${duration},
  "difficulty": "${level}",
  "exercises": [
    {
      "name": "Push Up",
      "sets": 3,
      "reps": 12,
      "rest": 60,
      "instructions": "1. Start in a high plank.\\n2. Lower chest to floor.\\n3. Push back up.",
      "benefits": "Builds chest, shoulder, and tricep strength while engaging the core."
    }
  ]
}`;

    const ai = await callGemini(supabaseAdmin, [{ text: systemPrompt }]);
    if (!ai.ok) {
      return new Response(JSON.stringify({ error: ai.error }), {
        status: ai.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const jsonMatch = ai.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return new Response(JSON.stringify({ error: "NO_JSON_IN_RESPONSE" }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const workout = JSON.parse(jsonMatch[0]);
    workout.time_slot = timeSlot;
    workout.difficulty = level;
    workout.is_completed = false;

    return new Response(JSON.stringify({ workout }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("generate-workout error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
