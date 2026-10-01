import { supabase } from "@/integrations/supabase/client";
import { bestMatch } from "@/lib/exerciseMatch";

export interface ExerciseMediaRow {
  exercise_name: string;
  youtube_video_id: string | null;
  thumbnail_url: string | null;
}

// The whole video library is a few hundred small rows, so fetch it once per session
// and match names locally. That is one request instead of one-or-two per exercise,
// and lets us match fuzzily ("Squats" / "Push-ups" / "Child's Pose") which a database
// ILIKE on the exact text cannot.
let library: Promise<ExerciseMediaRow[]> | null = null;

export function loadExerciseMedia(): Promise<ExerciseMediaRow[]> {
  if (!library) {
    library = (async () => {
      const { data, error } = await supabase
        .from("exercise_media")
        .select("exercise_name, youtube_video_id, thumbnail_url")
        .not("youtube_video_id", "is", null);
      if (error) throw error;
      return (data ?? []) as ExerciseMediaRow[];
    })().catch((e) => {
      library = null; // let the next call retry (e.g. after going back online)
      throw e;
    });
  }
  return library;
}

/** The tutorial video row for an exercise, however its name is spelled, or null. */
export async function findExerciseMedia(name: string): Promise<ExerciseMediaRow | null> {
  const rows = await loadExerciseMedia();
  return bestMatch(name, rows);
}
