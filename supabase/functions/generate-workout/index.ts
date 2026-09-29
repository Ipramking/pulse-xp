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
    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    if (!GEMINI_API_KEY) {
      return new Response(JSON.stringify({ error: "AI_NOT_CONFIGURED" }), {
        status: 503,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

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
      .select("fitness_level, workout_goal, workout_location")
      .eq("user_id", user.id)
      .maybeSingle();

    const level = profile?.fitness_level || "beginner";
    const goal = profile?.workout_goal || "general_fitness";
    const location = profile?.workout_location || "home";

    const intensity = preferences?.intensity || (timeSlot === "morning" ? "light" : "balanced");
    const duration = preferences?.duration || (timeSlot === "morning" ? 15 : 30);
    const focus = preferences?.focus || "full_body";
    const mood = preferences?.mood || "neutral";

    let moodContext = "";
    if (mood === "tired") moodContext = "User is TIRED. Reduce volume, focus on movement quality over intensity.";
    if (mood === "stressed") moodContext = "User is STRESSED. Focus on rhythmic movement, stress relief, and breathing.";
    if (mood === "energetic") moodContext = "User is ENERGETIC. Push the limits! High intensity allowed.";

    let intensityContext = "";
    if (intensity === "light") intensityContext = "INTENSITY: LIGHT. Low impact, steady state, or mobility focus. RPE 3-4/10.";
    if (intensity === "hard") intensityContext = "INTENSITY: HARD. High volume, supersets, or HIIT. RPE 8-9/10.";
    if (intensity === "balanced") intensityContext = "INTENSITY: MODERATE. Standard sets, good recovery. RPE 6-7/10.";

    let goalContext = "";
    if (goal === "calisthenics" || focus === "calisthenics") {
      goalContext = "CALISTHENICS FOCUS: Prioritize bodyweight skill-progression exercises — push-up/pull-up/dip variations, static holds (plank, hollow hold, L-sit, wall handstand), and control work — over generic cardio drills. Frame benefits around building toward advanced skills (pistol squat, muscle-up, front lever, handstand push-up, planche) with sensible regressions for lower fitness levels.";
    }

    let equipmentContext = "";
    if (location === "home") {
      equipmentContext = "LOCATION: HOME. **CRITICAL**: Use ONLY bodyweight exercises. NO dumbbells, barbells, machines, or gym equipment allowed. Examples: push-ups, squats, planks, lunges, burpees, mountain climbers.";
    } else if (location === "gym") {
      equipmentContext = "LOCATION: GYM. Full equipment available: dumbbells, barbells, machines, cables, etc.";
    } else {
      equipmentContext = "LOCATION: OUTDOOR/PARK. Bodyweight + minimal equipment (pull-up bar, bench).";
    }

    const exerciseListStr = Array.isArray(allowedExercises) && allowedExercises.length > 0
      ? allowedExercises.join(", ")
      : "Push Up, Squat, Lunge, Plank, Jumping Jack, Mountain Climber, Glute Bridge, Crunch, High Knees, Wall Sit";

    const systemPrompt = `
You are an expert fitness coach. Generate a JSON workout based on:
Profile: Level=${level}, Goal=${goal}, Focus=${focus}.
Context: TimeSlot=${timeSlot}, Duration=${duration}min.
Preferences: ${intensityContext}
Mood Adjustment: ${moodContext}
${equipmentContext}
${goalContext}

CRITICAL RULES:
1. "difficulty": "beginner", "intermediate", "advanced".
2. "rest": ${intensity === "hard" ? "30s-45s" : intensity === "light" ? "60s-90s" : "60s"}.
3. "exercises": Generate exercises to fill ${duration} minutes.
4. **INSTRUCTIONS**: Must be DETAILED. 3-4 steps. Numbered lines separated by \\n. NOT just "Do the exercise".
5. **BENEFITS**: You MUST provide a "benefits" field. Explain 1 specific physiological benefit.
6. **EQUIPMENT**: ${location === "home" ? "STRICTLY NO EQUIPMENT (Bodyweight)." : "Standard Gym Equipment."}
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

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: systemPrompt }] }] }),
      }
    );

    if (!response.ok) {
      const status = response.status === 429 ? 429 : 502;
      const errorText = await response.text();
      console.error("Gemini API error:", response.status, errorText);
      return new Response(JSON.stringify({ error: status === 429 ? "RATE_LIMIT" : "AI_UPSTREAM_ERROR" }), {
        status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    const jsonMatch = text?.match(/\{[\s\S]*\}/);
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
