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
  // Added with their tutorial videos (glute, Pilates, low-impact, posture and mobility)
  "Single Leg Glute Bridge", "Banded Lateral Walk", "Squat Pulse", "Pilates Hundred", "Pilates Swimming", "Scissor Kick", "Toe Taps", "Reverse Crunch", "Side Lying Leg Lift", "Step Jack", "Pelvic Tilt", "Tricep Kickback", "Marching In Place", "Wall Angel", "Happy Baby Pose", "Single Leg Stretch", "Butterfly Stretch", "Incline Push Up",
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
  // Added with their tutorial videos (glute, Pilates, low-impact, posture and mobility)
  "Burpee", "Dumbbell Hip Thrust", "Monster Walk", "Pilates Roll Up",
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

/** Bodyweight skill-progression exercises, pulled from all three tiers above. */
export const CALISTHENICS_EXERCISES = [
  // foundations
  "Push Up", "Knee Push Up", "Wall Push Up", "Plank", "Side Plank", "Hollow Hold",
  "Superman", "Wall Sit", "Squat", "Lunge", "Glute Bridge", "Bird Dog", "Dead Bug",
  // intermediate progressions
  "Diamond Push Up", "Wide Push Up", "Decline Push Up", "Pike Push Up", "Pull Up",
  "Chin Up", "Inverted Row", "Dip", "Hollow Rock", "V Up", "Hanging Knee Raise",
  "Bear Crawl", "Crab Walk", "Plank Shoulder Tap", "Plank Hip Dip",
  // advanced skills
  "Pistol Squat", "Archer Push Up", "One Arm Push Up", "Handstand Push Up",
  "L Sit", "Muscle Up", "Dragon Flag", "Front Lever", "Back Lever", "Ring Dip",
  "Ring Push Up", "Toes To Bar", "Hanging Leg Raise", "Clapping Push Up",
  "Typewriter Pull Up", "Archer Pull Up", "Handstand Walk", "Planche Push Up",
  "Human Flag", "Ring Muscle Up", "Ring Row", "Front Lever Row", "Straddle Planche",
];

/** Returns the allowed exercise pool for a given fitness level (progressive),
 * narrowed to bodyweight skill work when the user's goal/focus is calisthenics. */
export function getExercisePool(fitnessLevel: string, goal?: string): string[] {
  const level = fitnessLevel?.toLowerCase() || "beginner";
  let pool: string[];
  if (level === "advanced") {
    pool = [...BEGINNER_EXERCISES, ...INTERMEDIATE_EXERCISES, ...ADVANCED_EXERCISES];
  } else if (level === "intermediate") {
    pool = [...BEGINNER_EXERCISES, ...INTERMEDIATE_EXERCISES];
  } else {
    pool = [...BEGINNER_EXERCISES];
  }

  if (goal === "calisthenics") {
    const calisthenicsPool = CALISTHENICS_EXERCISES.filter((name) => pool.includes(name));
    if (calisthenicsPool.length > 0) return calisthenicsPool;
  }

  return pool;
}
