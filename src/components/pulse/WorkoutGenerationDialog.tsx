import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { GlowButton } from "@/components/pulse/GlowButton";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Battery, Zap, Clock, Dumbbell, Activity, Brain, Scale, Waves } from "lucide-react";
import { cn } from "@/lib/utils";

export interface WorkoutPreferences {
    intensity: "light" | "balanced" | "hard";
    duration: number;
    focus: "full_body" | "upper" | "lower" | "cardio" | "mobility" | "calisthenics";
    mood: "energetic" | "tired" | "stressed" | "neutral";
}

interface WorkoutGenerationDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onGenerate: (prefs: WorkoutPreferences) => void;
    timeSlot: string;
}

export const WorkoutGenerationDialog = ({
    open,
    onOpenChange,
    onGenerate,
    timeSlot,
}: WorkoutGenerationDialogProps) => {
    const [intensity, setIntensity] = useState<"light" | "balanced" | "hard">("balanced");
    const [duration, setDuration] = useState([30]);
    const [focus, setFocus] = useState<string>("full_body");
    const [mood, setMood] = useState<string>("neutral");

    const handleGenerate = () => {
        onGenerate({
            intensity,
            duration: duration[0],
            focus: focus as any,
            mood: mood as any,
        });
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-md bg-zinc-950 border-zinc-800 text-zinc-100 p-4 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader className="mb-4">
                    <DialogTitle className="text-xl font-semibold flex items-center gap-2">
                        <Brain className="w-5 h-5 text-indigo-500" />
                        Session Configuration
                    </DialogTitle>
                    <DialogDescription className="text-zinc-400">
                        Customize parameters for your {timeSlot} workout.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-6 sm:space-y-8">
                    {/* Intensity Selection */}
                    <div className="space-y-3">
                        <Label className="text-sm font-medium text-zinc-300 uppercase tracking-wider">Intensity Level</Label>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3">
                            {[
                                { id: "light", label: "Light", icon: Battery },
                                { id: "balanced", label: "Balanced", icon: Scale },
                                { id: "hard", label: "Intense", icon: Zap },
                            ].map((item) => {
                                const isSelected = intensity === item.id;
                                return (
                                    <button
                                        key={item.id}
                                        onClick={() => setIntensity(item.id as any)}
                                        className={cn(
                                            "flex flex-col items-center justify-center p-3 sm:p-4 rounded-xl border transition-all duration-200 min-h-[80px] sm:min-h-[90px]",
                                            isSelected
                                                ? "bg-zinc-900 border-indigo-500 text-indigo-400 shadow-sm"
                                                : "bg-zinc-900/50 border-zinc-800 text-zinc-500 hover:border-zinc-700 hover:bg-zinc-900"
                                        )}
                                    >
                                        <item.icon className={cn("w-5 h-5 sm:w-6 sm:h-6 mb-2 sm:mb-3", isSelected ? "text-indigo-400" : "text-zinc-500")} />
                                        <span className="text-xs sm:text-sm font-semibold">{item.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Duration Slider */}
                    <div className="space-y-4">
                        <div className="flex justify-between items-center">
                            <Label className="text-sm font-medium text-zinc-300 uppercase tracking-wider">Duration</Label>
                            <span className="text-sm font-mono font-medium text-indigo-400 bg-indigo-500/10 px-3 py-1 rounded-md">
                                {duration} min
                            </span>
                        </div>
                        <Slider
                            value={duration}
                            onValueChange={setDuration}
                            min={10}
                            max={60}
                            step={5}
                            className="py-2"
                        />
                        <div className="flex justify-between text-[10px] text-zinc-500 font-medium uppercase tracking-wider px-1">
                            <span>10m</span>
                            <span>30m</span>
                            <span>60m</span>
                        </div>
                    </div>

                    {/* Focus Area */}
                    <div className="space-y-3">
                        <Label className="text-sm font-medium text-zinc-300 uppercase tracking-wider">Target Focus</Label>
                        <div className="flex flex-wrap gap-2">
                            {[
                                { id: "full_body", label: "Full Body" },
                                { id: "upper", label: "Upper" },
                                { id: "lower", label: "Lower" },
                                { id: "cardio", label: "Cardio" },
                                { id: "mobility", label: "Mobility" },
                                { id: "calisthenics", label: "Calisthenics" },
                            ].map((item) => (
                                <button
                                    key={item.id}
                                    onClick={() => setFocus(item.id)}
                                    className={cn(
                                        "px-4 py-2 rounded-lg text-xs font-semibold border transition-all",
                                        focus === item.id
                                            ? "bg-zinc-100 text-zinc-900 border-zinc-100"
                                            : "bg-transparent text-zinc-400 border-zinc-800 hover:border-zinc-600"
                                    )}
                                >
                                    {item.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Mood / Context */}
                    <div className="space-y-3">
                        <Label className="text-sm font-medium text-zinc-300 uppercase tracking-wider">Current State</Label>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {[
                                { id: "energetic", icon: Zap, label: "Fresh" },
                                { id: "neutral", icon: Activity, label: "Normal" },
                                { id: "tired", icon: Battery, label: "Tired" },
                                { id: "stressed", icon: Waves, label: "Stressed" },
                            ].map((item) => {
                                const isSelected = mood === item.id;
                                return (
                                    <button
                                        key={item.id}
                                        onClick={() => setMood(item.id)}
                                        className={cn(
                                            "flex flex-col items-center p-3 sm:p-4 rounded-lg border transition-all min-h-[70px] sm:min-h-[80px]",
                                            isSelected
                                                ? "bg-zinc-900 border-indigo-500/50 text-indigo-400"
                                                : "bg-transparent border-transparent hover:bg-zinc-900 text-zinc-500"
                                        )}
                                    >
                                        <item.icon className="w-5 h-5 mb-2" />
                                        <span className="text-[10px] font-semibold">{item.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <GlowButton className="w-full h-12 sm:h-14 text-sm sm:text-base font-semibold tracking-wide bg-indigo-600 hover:bg-indigo-500" onClick={handleGenerate}>
                        Generate Session
                    </GlowButton>
                </div>
            </DialogContent>
        </Dialog>
    );
};

import { Sparkles } from "lucide-react";
