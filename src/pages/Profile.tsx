import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { BottomNav } from "@/components/pulse/BottomNav";
import { GlassCard } from "@/components/pulse/GlassCard";
import { GlassInput } from "@/components/pulse/GlassInput";
import { GlowButton } from "@/components/pulse/GlowButton";
import { LevelBadge } from "@/components/pulse/LevelBadge";
import { XPBar } from "@/components/pulse/XPBar";
import { AchievementBadge } from "@/components/pulse/AchievementBadge";
import { SeasonBadges } from "@/components/pulse/SeasonBadges";
import { PageHeader } from "@/components/pulse/PageHeader";
import { PageAmbient } from "@/components/pulse/PageAmbient";
import { SectionLabel } from "@/components/pulse/SectionLabel";
import { SkeletonCard } from "@/components/pulse/SkeletonCard";
import { useProgression } from "@/hooks/useProgression";
import { useAchievements, ACHIEVEMENTS } from "@/hooks/useAchievements";
import { supabase } from "@/integrations/supabase/client";
import { User, Barbell, Target, MapPin, Calendar, Gear, SignOut, Camera, CircleNotch, Sparkle, Trophy } from "@phosphor-icons/react";
import { toast } from "sonner";

interface ProfileData {
  display_name: string | null;
  fitness_level: string | null;
  workout_goal: string | null;
  workout_location: string | null;
  preferred_days: number[] | null;
  avatar_url: string | null;
}

const fitnessLevelLabels: Record<string, string> = {
  beginner: "E-Rank Awakened",
  intermediate: "C-Rank Hunter",
  advanced: "S-Rank Monarch",
};

const goalLabels: Record<string, string> = {
  strength: "Build Strength",
  calisthenics: "Calisthenics",
  cardio: "Cardio & Endurance",
  flexibility: "Flexibility",
  weight_loss: "Weight Loss",
  general_fitness: "General Fitness",
};

const locationLabels: Record<string, string> = {
  home: "At Home",
  gym: "At the Gym",
  outdoor: "Outdoors",
};

const Profile = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { progression } = useProgression();
  const { unlockedAchievements, isUnlocked, loading: achievementsLoading } = useAchievements();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [stats, setStats] = useState({ workouts: 0, streak: 0, longestStreak: 0, totalXp: 0 });

  useEffect(() => {
    if (user) {
      fetchProfile();
      fetchStats();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the trigger changes; the helper it calls is re-created every render, so listing it would refetch on every render
  }, [user]);

  const fetchProfile = async () => {
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", user?.id)
      .single();
    if (data) {
      setProfile(data as ProfileData);
      setDisplayName(data.display_name || "");
      setAvatarUrl(data.avatar_url || null);
    }
  };

  const fetchStats = async () => {
    const [historyRes, streakRes, progressionRes] = await Promise.all([
      supabase.from("workout_history").select("id, xp_earned", { count: "exact" }).eq("user_id", user?.id),
      supabase.from("user_streaks").select("*").eq("user_id", user?.id).single(),
      supabase.from("user_progression").select("total_xp").eq("user_id", user?.id).single(),
    ]);
    
    const totalXpFromHistory = historyRes.data?.reduce((sum, item) => sum + (item.xp_earned || 0), 0) || 0;
    
    setStats({
      workouts: historyRes.count || 0,
      streak: streakRes.data?.current_streak || 0,
      longestStreak: streakRes.data?.longest_streak || 0,
      totalXp: progressionRes.data?.total_xp || totalXpFromHistory,
    });
  };

  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !user) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be less than 5MB");
      return;
    }

    setUploadingAvatar(true);

    try {
      const fileExt = file.name.split(".").pop();
      const filePath = `${user.id}/avatar.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("avatars")
        .getPublicUrl(filePath);

      const newAvatarUrl = `${urlData.publicUrl}?t=${Date.now()}`;

      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: newAvatarUrl })
        .eq("user_id", user.id);

      if (updateError) throw updateError;

      setAvatarUrl(newAvatarUrl);
      toast.success("Avatar updated!");
    } catch (error) {
      console.error("Avatar upload error:", error);
      toast.error("Failed to upload avatar");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: displayName })
      .eq("user_id", user?.id);
    setSaving(false);
    if (error) {
      toast.error("Failed to update profile");
    } else {
      toast.success("Profile updated");
      setEditing(false);
      fetchProfile();
    }
  };

  const handleLogout = async () => {
    await signOut();
    navigate("/");
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const unlockedCount = unlockedAchievements.length;

  return (
    <div className="min-h-screen bg-background pb-24 px-4 pt-8">
      <PageAmbient variant="warm" />
      <div className="max-w-md mx-auto space-y-6">
        {/* Header */}
        <PageHeader
          title="Profile"
          action={
            <button
              onClick={() => navigate("/settings")}
              className="p-2 rounded-xl hover:bg-muted transition-colors"
            >
              <Gear className="w-6 h-6 text-muted-foreground" />
            </button>
          }
        />

        {/* Avatar, Name & Level - Improved Layout */}
        <GlassCard className="animate-slide-up" style={{ animationDelay: "100ms" }}>
          <div className="flex items-start gap-4 py-2">
            {/* Avatar */}
            <div className="relative flex-shrink-0">
              <div className="w-20 h-20 rounded-full bg-primary/20 flex items-center justify-center text-xl font-bold text-primary overflow-hidden">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                ) : displayName ? (
                  getInitials(displayName)
                ) : (
                  <User className="w-8 h-8" />
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAvatar}
                className="absolute bottom-0 right-0 p-1.5 rounded-full bg-primary text-primary-foreground shadow-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {uploadingAvatar ? <CircleNotch className="w-3 h-3 animate-spin" /> : <Camera className="w-3 h-3" />}
              </button>
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                {progression && <LevelBadge level={progression.currentLevel} size="sm" />}
              </div>
              {editing ? (
                <div className="space-y-3">
                  <GlassInput
                    label="Display Name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                  />
                  <div className="flex gap-2">
                    <GlowButton variant="secondary" onClick={() => setEditing(false)} size="sm" className="flex-1">
                      Cancel
                    </GlowButton>
                    <GlowButton onClick={handleSave} disabled={saving} size="sm" className="flex-1">
                      {saving ? "Saving..." : "Save"}
                    </GlowButton>
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-lg font-semibold truncate">{profile?.display_name || "Set your name"}</p>
                  <p className="text-sm text-muted-foreground truncate">{user?.email}</p>
                  <button onClick={() => setEditing(true)} className="mt-1 text-xs text-primary hover:underline">
                    Edit Profile
                  </button>
                </>
              )}
            </div>
          </div>
        </GlassCard>

        {/* XP Progress */}
        {progression && (
          <GlassCard className="animate-slide-up" style={{ animationDelay: "150ms" }}>
            <div className="flex items-center gap-2 mb-3">
              <Sparkle className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-medium text-muted-foreground">XP Progress</h3>
            </div>
            <XPBar
              currentXp={progression.totalXp}
              xpToNext={progression.xpToNextLevel}
              progress={progression.xpProgress}
              level={progression.currentLevel}
            />
            <p className="text-center text-sm text-muted-foreground mt-3">
              Total XP: <span className="text-primary font-semibold">{stats.totalXp.toLocaleString()}</span>
            </p>
          </GlassCard>
        )}

        {/* Achievements */}
        <GlassCard className="animate-slide-up" style={{ animationDelay: "175ms" }}>
          <div className="flex items-center gap-2 mb-4">
            <Trophy className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-medium text-muted-foreground">
              Titles Earned ({unlockedCount}/{ACHIEVEMENTS.length})
            </h3>
          </div>
          {achievementsLoading ? (
            <SkeletonCard lines={2} />
          ) : (
            <div className="grid grid-cols-5 gap-3">
              {ACHIEVEMENTS.map((achievement) => (
                <AchievementBadge
                  key={achievement.id}
                  achievement={achievement}
                  unlocked={isUnlocked(achievement.id)}
                  size="sm"
                  showDetails={false}
                />
              ))}
            </div>
          )}
        </GlassCard>

        <SeasonBadges />

        {/* Stats */}
        <GlassCard className="animate-slide-up" style={{ animationDelay: "200ms" }}>
          <SectionLabel>Your Stats</SectionLabel>
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <p className="text-2xl font-bold text-primary">{stats.workouts}</p>
              <p className="text-xs text-muted-foreground">Workouts</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-primary">{stats.streak}</p>
              <p className="text-xs text-muted-foreground">Current Streak</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-primary">{stats.longestStreak}</p>
              <p className="text-xs text-muted-foreground">Best Streak</p>
            </div>
          </div>
        </GlassCard>

        {/* Preferences */}
        <GlassCard className="animate-slide-up" style={{ animationDelay: "300ms" }}>
          <SectionLabel>Workout Preferences</SectionLabel>
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Barbell className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Starting Rank</p>
                <p className="font-medium">{profile?.fitness_level ? fitnessLevelLabels[profile.fitness_level] ?? profile.fitness_level : "Not set"}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Target className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Goal</p>
                <p className="font-medium">{profile?.workout_goal ? goalLabels[profile.workout_goal] : "Not set"}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <MapPin className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Location</p>
                <p className="font-medium">{profile?.workout_location ? locationLabels[profile.workout_location] : "Not set"}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Calendar className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Preferred Days</p>
                <p className="font-medium">{profile?.preferred_days?.length ? `${profile.preferred_days.length} days/week` : "Not set"}</p>
              </div>
            </div>
          </div>
          <button onClick={() => navigate("/onboarding")} className="mt-4 text-sm text-primary hover:underline">
            Update Preferences
          </button>
        </GlassCard>

        {/* Logout */}
        <GlassCard hover onClick={handleLogout} className="animate-slide-up cursor-pointer" style={{ animationDelay: "400ms" }}>
          <div className="flex items-center gap-3 text-destructive">
            <SignOut className="w-5 h-5" />
            <span className="font-medium">Log Out</span>
          </div>
        </GlassCard>
      </div>
      <BottomNav />
    </div>
  );
};

export default Profile;
