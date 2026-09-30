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
      .select("fitness_level, workout_goal, workout_location, goals, equipment, starting_rank_preference")
      .eq("user_id", user.id)
      .maybeSingle();

    const level = profile?.fitness_level || "beginner";
    const goal = profile?.workout_goal || "general_fitness";
    const location = profile?.workout_location || "home";
    // goals/equipment are new (multi-select onboarding); fall back to the
    // old singular fields for users who onboarded before those existed.
    const goalList: string[] = Array.isArray(profile?.goals) && profile.goals.length > 0 ? profile.goals : [goal];
    const equipmentList: string[] = Array.isArray(profile?.equipment) ? profile.equipment : [];
    const rankPreference: string | null = profile?.starting_rank_preference || null;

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

    // ── Goals: combine every selected goal's context rather than picking one ──
    const goalContextMap: Record<string, string> = {
      strength: "STRENGTH FOCUS: Prioritize progressive-overload compound movements (squats, presses, rows, deadlift-pattern variations appropriate to available equipment) with lower rep ranges (4-8) and longer rests.",
      calisthenics: "CALISTHENICS FOCUS: Prioritize bodyweight skill-progression exercises — push-up/pull-up/dip variations, static holds (plank, hollow hold, L-sit, wall handstand), and control work — over generic cardio drills. Frame benefits around building toward advanced skills (pistol squat, muscle-up, front lever, handstand push-up, planche) with sensible regressions for lower fitness levels.",
      cardio: "CARDIO/ENDURANCE FOCUS: Include higher-rep or timed-interval work, shorter rests, and movement patterns that elevate heart rate.",
      flexibility: "FLEXIBILITY/MOBILITY FOCUS: Include dynamic stretches, controlled range-of-motion work, and mobility drills (hip openers, thoracic rotations, hamstring/calf stretches) alongside any strength work.",
      weight_loss: "FAT LOSS FOCUS: Favor higher-volume circuits, shorter rest periods, and a mix of resistance + cardio-style movements to maximize calorie expenditure while preserving muscle.",
      general_fitness: "GENERAL FITNESS FOCUS: Balanced mix of strength, mobility, and light cardio across major muscle groups.",
    };
    const activeGoals = focus === "calisthenics" && !goalList.includes("calisthenics")
      ? [...goalList, "calisthenics"]
      : goalList;
    const goalContexts = [...new Set(activeGoals)].map((g) => goalContextMap[g]).filter(Boolean);
    let goalContext = goalContexts.join("\n");
    if (goalContexts.length > 1) {
      goalContext += "\nMULTIPLE GOALS SELECTED — combine compatible training methods intelligently in the SAME workout (e.g. blend bodyweight calisthenics moves with weighted strength moves where equipment allows) rather than picking just one. Avoid duplicating near-identical exercises across goals, and balance total volume/recovery instead of maximizing every goal separately. If goals genuinely conflict, balance them rather than favoring one.";
    }

    // ── Equipment: use the real onboarding list when we have one, otherwise
    // fall back to the old blunt location-only rule for pre-existing users ──
    const hasRealEquipment = equipmentList.some(
      (e) => !/bodyweight|no equipment/i.test(e)
    );
    let equipmentContext = "";
    if (equipmentList.length > 0) {
      equipmentContext = hasRealEquipment
        ? `AVAILABLE EQUIPMENT: ${equipmentList.join(", ")}. Only use exercises that fit this exact equipment list (or true bodyweight moves) — never assume equipment the user didn't select.`
        : "**CRITICAL**: User selected bodyweight-only / no equipment. NO dumbbells, barbells, machines. Examples: push-ups, squats, planks, lunges, burpees, mountain climbers.";
    } else if (location === "home") {
      equipmentContext = "LOCATION: HOME. **CRITICAL**: Use ONLY bodyweight exercises. NO dumbbells, barbells, machines, or gym equipment allowed. Examples: push-ups, squats, planks, lunges, burpees, mountain climbers.";
    } else if (location === "gym") {
      equipmentContext = "LOCATION: GYM. Full equipment available: dumbbells, barbells, machines, cables, etc.";
    } else {
      equipmentContext = "LOCATION: OUTDOOR/PARK. Bodyweight + minimal equipment (pull-up bar, bench).";
    }

    // ── Onboarding rank preference: a difficulty nudge, not proof of ability ──
    const rankIntensityMap: Record<string, string> = {
      F: "very light — minimal complexity, long rests, focus on form",
      E: "light — basic movements, moderate rests",
      D: "light-to-moderate — comfortable with basics, slightly higher volume",
      C: "moderate-to-hard — proven fitness, shorter rests, more complex movements",
      B: "hard — high volume, complex compound movements",
      A: "very hard — minimal rest, advanced compound work",
      S: "maximal — elite intensity and volume",
    };
    const rankContext = rankPreference
      ? `RANK PREFERENCE: User selected ${rankPreference}-Rank at onboarding (${rankIntensityMap[rankPreference] ?? "moderate"}). Treat this as an initial difficulty preference layered on top of their fitness level — not proof of actual ability — and let it meaningfully shape exercise complexity, set/rep counts, and rest periods.`
      : "";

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
${rankContext}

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
