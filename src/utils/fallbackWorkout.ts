import { TimeSlot } from "@/components/pulse/TimeSlotIndicator";

interface WorkoutProfile {
    fitness_level?: string;
    workout_goal?: string;
    workout_location?: string;
}

const difficultySettings = {
    beginner: { sets: 3, reps: 10, rest: 60, duration: 20 },
    intermediate: { sets: 4, reps: 12, rest: 45, duration: 30 },
    advanced: { sets: 4, reps: 15, rest: 30, duration: 45 },
};

export const generateFallbackWorkout = (
    slot: TimeSlot,
    profile: WorkoutProfile | null
) => {
    const level = profile?.fitness_level || "beginner";
    const goal = profile?.workout_goal || "general_fitness";

    const settings = difficultySettings[level as keyof typeof difficultySettings] || difficultySettings.beginner;

    // Exercise pool
    const exercises: Record<string, { name: string; type: string; isTime?: boolean; benefits?: string }[]> = {
        strength: [
            { name: "Push-ups", type: "upper" },
            { name: "Squats", type: "lower" },
            { name: "Lunges", type: "lower" },
            { name: "Plank", type: "core", isTime: true },
            { name: "Glute Bridges", type: "lower" },
            { name: "Shoulder Taps", type: "upper" }
        ],
        calisthenics: [
            { name: "Push Up", type: "upper", benefits: "Builds pressing strength through chest, shoulders, and triceps — the foundation for harder push-up progressions." },
            { name: "Pull Up", type: "upper", benefits: "Builds back and grip strength, the single most important skill to progress toward a muscle-up." },
            { name: "Dip", type: "upper", benefits: "Develops the tricep and chest strength needed for advanced pressing skills like the planche." },
            { name: "Pistol Squat", type: "lower", benefits: "Builds unilateral leg strength, balance, and mobility far beyond what a regular squat offers." },
            { name: "L Sit", type: "core", isTime: true, benefits: "Trains core compression and hip flexor strength required for holds like the front lever." },
            { name: "Handstand Push Up", type: "upper", isTime: true, benefits: "Builds shoulder stability and overhead pressing strength — the base skill for a freestanding handstand." },
        ],
        cardio: [
            { name: "Jumping Jacks", type: "cardio" },
            { name: "Mountain Climbers", type: "cardio" },
            { name: "Burpees", type: "cardio" },
            { name: "High Knees", type: "cardio" },
            { name: "Skaters", type: "cardio" }
        ],
        flexibility: [
            { name: "Cat-Cow Stretch", type: "flexibility", isTime: true },
            { name: "Child's Pose", type: "flexibility", isTime: true },
            { name: "Downward Dog", type: "flexibility", isTime: true },
            { name: "Pigeon Pose", type: "flexibility", isTime: true }
        ],
        general_fitness: [
            { name: "Push-ups", type: "upper" },
            { name: "Jumping Jacks", type: "cardio" },
            { name: "Squats", type: "lower" },
            { name: "Plank", type: "core", isTime: true }
        ]
    };

    // Select exercises based on goal (or fallback to general)
    const pool = exercises[goal as keyof typeof exercises] || exercises.general_fitness;
    const selectedExercises = pool.slice(0, level === 'beginner' ? 4 : 6).map(ex => ({
        name: ex.name,
        sets: settings.sets,
        reps: ex.isTime ? 30 : settings.reps, // 30s for time-based
        rest: settings.rest,
        estimated_duration: ex.isTime ? 30 : settings.reps * 3,
        description: `A fundamental ${ex.type} exercise.`,
        instructions: "Focus on form and controlled breathing.",
        benefits: ex.benefits || `Improves ${ex.type} strength and stability.`
    }));

    const titles = {
        morning: "Morning Energizer",
        afternoon: "Midday Power",
        night: "Evening Wind-down"
    };

    return {
        title: `${titles[slot]} (${goal.replace('_', ' ')})`,
        description: `A ${level} level session to hit your ${goal.replace('_', ' ')} goals.`,
        exercises: selectedExercises,
        duration_minutes: settings.duration,
        difficulty: level,
        time_slot: slot,
        is_completed: false
    };
};
