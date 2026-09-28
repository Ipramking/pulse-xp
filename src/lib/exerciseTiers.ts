/**
 * PULSE XP — Tiered Exercise Library
 *
 * Progressive access:
 *  Beginner     → beginner pool only
 *  Intermediate → beginner + intermediate
 *  Advanced     → all three pools
 */

export const BEGINNER_EXERCISES = [
  "Push Up", "Squat", "Lunge", "Plank", "Jumping Jack",
  "Mountain Climber", "Glute Bridge", "Crunch", "Bicycle Crunch",
  "Superman", "Donkey Kick", "Fire Hydrant", "Bird Dog", "Dead Bug",
  "Side Plank", "High Knees", "Calf Raise", "Tricep Dip", "Wall Sit",
  "Step Up", "Reverse Lunge", "Leg Raise", "Russian Twist", "Inchworm",
  "Hip Thrust", "Hollow Hold", "Knee Push Up", "Good Morning", "Clam Shell",
  "Lateral Raise", "Bicep Curl", "Front Raise", "Flutter Kick",
  "Standing Oblique Crunch", "Arm Circle", "Cat Cow", "Cobra Stretch",
  "Child Pose", "Downward Dog", "Quad Stretch", "Hamstring Stretch",
  "Hip Flexor Stretch", "Shoulder Stretch", "Chest Stretch",
  "Standing Side Bend", "Back Extension", "Hip Circle",
  "Seated Forward Bend", "Standing Knee Raise", "Heel Touch Crunch",
  "Wall Push Up", "Low Back Stretch", "Torso Rotation", "Seated Leg Raise",
  "Overhead Press", "Neck Stretch", "Ankle Circle", "Pigeon Stretch",
  "Figure Four Stretch", "Chest Opener Stretch",
];

export const INTERMEDIATE_EXERCISES = [
  "Diamond Push Up", "Wide Push Up", "Decline Push Up", "Push Up To T",
  "Bulgarian Split Squat", "Sumo Squat", "Jump Squat", "Goblet Squat",
  "Box Jump", "Walking Lunge", "Lateral Lunge", "Curtsy Lunge",
  "Pike Push Up", "Arnold Press", "Bent Over Row", "Renegade Row",
  "Pull Up", "Chin Up", "Inverted Row", "Plank Shoulder Tap",
  "Plank Hip Dip", "Hollow Rock", "V Up", "Hanging Knee Raise",
  "Jump Lunge", "Speed Skater", "Broad Jump", "Bear Crawl",
  "Crab Walk", "Tuck Jump", "Ab Wheel Rollout", "Single Leg Deadlift",
  "Single Leg Hip Thrust", "Plyometric Push Up", "Spiderman Push Up",
  "Dive Bomber Push Up", "Dip", "Kettlebell Swing", "Turkish Get Up",
  "Elevated Glute Bridge", "Frog Pump", "Face Pull", "Pallof Press",
  "Decline Crunch", "Oblique Crunch", "Lat Pulldown", "Chest Press",
  "Dumbbell Fly", "Hammer Curl", "Tricep Extension", "Skater Hop",
  "Lateral Bound", "Band Pull Apart", "Windshield Wiper",
  "Seated Row", "Hip Abduction", "Hip Adduction",
  "Resistance Band Curl", "Resistance Band Press", "Sumo Deadlift",
];

export const ADVANCED_EXERCISES = [
  "Pistol Squat", "Archer Push Up", "One Arm Push Up",
  "Handstand Push Up", "L Sit", "Muscle Up", "Nordic Curl",
  "Dragon Flag", "Front Lever", "Back Lever", "Ring Dip",
  "Ring Push Up", "Toes To Bar", "Hanging Leg Raise",
  "Clapping Push Up", "Typewriter Pull Up", "Archer Pull Up",
  "Explosive Pull Up", "Weighted Dip", "Deficit Push Up",
  "Handstand Walk", "Planche Push Up", "Human Flag",
  "Power Clean", "Hang Clean", "Push Press", "Clean And Jerk",
  "Depth Jump", "Single Leg Box Jump", "Reactive Push Up",
  "Plyometric Lunge", "Weighted Pull Up", "Weighted Chin Up",
  "Overhead Squat", "Front Squat", "Romanian Deadlift",
  "Conventional Deadlift", "Barbell Squat", "Bench Press",
  "Incline Bench Press", "Barbell Row", "Barbell Overhead Press",
  "Hip Thrust Barbell", "Nordic Hamstring Curl", "Glute Ham Raise",
  "Ring Muscle Up", "Ring Row", "Front Lever Row",
  "Hanging Oblique Raise", "Weighted Russian Twist",
  "Plyometric Burpee", "Sprint Interval", "Bounding",
  "Box Jump High", "Straddle Planche", "Agility Run",
  "Weighted Lunge", "Single Arm Row", "Snatch",
];

/** Returns the allowed exercise pool for a given fitness level (progressive). */
export function getExercisePool(fitnessLevel: string): string[] {
  const level = fitnessLevel?.toLowerCase() || "beginner";
  if (level === "advanced") {
    return [...BEGINNER_EXERCISES, ...INTERMEDIATE_EXERCISES, ...ADVANCED_EXERCISES];
  }
  if (level === "intermediate") {
    return [...BEGINNER_EXERCISES, ...INTERMEDIATE_EXERCISES];
  }
  return [...BEGINNER_EXERCISES];
}
