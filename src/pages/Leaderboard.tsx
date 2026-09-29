import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { BottomNav } from "@/components/pulse/BottomNav";
import { GlassCard } from "@/components/pulse/GlassCard";
import { supabase } from "@/integrations/supabase/client";
import { Trophy, Medal, Certificate, Fire, CircleNotch } from "@phosphor-icons/react";
import { PageAmbient } from "@/components/pulse/PageAmbient";
import { PageHeader } from "@/components/pulse/PageHeader";
import { SkeletonCard } from "@/components/pulse/SkeletonCard";

interface LeaderboardEntry {
    user_id: string;
    display_name: string;
    total_xp: number;
    current_level: number;
    avatar_url?: string;
}

const Leaderboard = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [leaders, setLeaders] = useState<LeaderboardEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [userRank, setUserRank] = useState<number | null>(null);

    useEffect(() => {
        fetchLeaderboard();
    }, []);

    const fetchLeaderboard = async () => {
        // Fetch top users by XP
        const { data: progressionData } = await supabase
            .from("user_progression")
            .select("user_id, total_xp, current_level")
            .order("total_xp", { ascending: false })
            .limit(50);

        if (!progressionData) {
            setLoading(false);
            return;
        }

        // Fetch profile data for these users
        const userIds = progressionData.map((p) => p.user_id);
        const { data: profileData } = await supabase
            .from("profiles")
            .select("user_id, display_name, avatar_url")
            .in("user_id", userIds);

        // Merge data
        const leaderboard: LeaderboardEntry[] = progressionData.map((prog) => {
            const profile = profileData?.find((p) => p.user_id === prog.user_id);
            return {
                user_id: prog.user_id,
                display_name: profile?.display_name || "Anonymous",
                total_xp: prog.total_xp,
                current_level: prog.current_level,
                avatar_url: profile?.avatar_url,
            };
        });

        setLeaders(leaderboard);

        // Find current user's rank
        const rank = leaderboard.findIndex((l) => l.user_id === user?.id);
        if (rank !== -1) {
            setUserRank(rank + 1);
        }

        setLoading(false);
    };

    const getRankIcon = (rank: number) => {
        if (rank === 1) return <Trophy className="w-6 h-6 text-yellow-500" />;
        if (rank === 2) return <Medal className="w-6 h-6 text-gray-400" />;
        if (rank === 3) return <Certificate className="w-6 h-6 text-amber-700" />;
        return null;
    };

    const getInitials = (name: string) => {
        return name
            .split(" ")
            .map((n) => n[0])
            .join("")
            .toUpperCase()
            .slice(0, 2);
    };

    return (
        <div className="min-h-screen bg-background pb-24 px-4 pt-8">
            {/* Header */}
            <PageAmbient variant="secondary" />
        <PageHeader
          title="Hunter Rankings"
          subtitle="Top hunters by XP"
          action={<Fire className="w-5 h-5 text-primary animate-pulse" />}
        />

            <div className="max-w-md mx-auto space-y-4">
                {/* User's Rank Card */}
                {userRank && (
                    <GlassCard className="animate-slide-up mystical-glow mystical-glow-primary">
                        <div className="flex items-center gap-3">
                            <div className="text-2xl font-bold text-primary">#{userRank}</div>
                            <div className="flex-1">
                                <p className="font-medium">Your Rank</p>
                                <p className="text-sm text-muted-foreground">
                                    {leaders.find((l) => l.user_id === user?.id)?.total_xp || 0} XP
                                </p>
                            </div>
                        </div>
                    </GlassCard>
                )}

                {/* Leaderboard List */}
                {loading ? (
                    <div className="space-y-2">
                      {[...Array(5)].map((_, i) => <SkeletonCard key={i} showAvatar lines={1} />)}
                    </div>
                ) : leaders.length === 0 ? (
                    <GlassCard className="text-center py-8">
                        <Trophy className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                        <p className="text-muted-foreground">No data yet</p>
                        <p className="text-sm text-muted-foreground mt-1">
                            Complete workouts to appear on the leaderboard!
                        </p>
                    </GlassCard>
                ) : (
                    leaders.map((leader, index) => {
                        const rank = index + 1;
                        const isCurrentUser = leader.user_id === user?.id;

                        return (
                            <GlassCard
                                key={leader.user_id}
                                className={`animate-slide-up ${isCurrentUser ? "ring-2 ring-primary mystical-glow mystical-glow-primary" : ""
                                    }`}
                                style={{ animationDelay: `${index * 30}ms` }}
                            >
                                <div className="flex items-center gap-3">
                                    {/* Rank */}
                                    <div className="w-12 flex items-center justify-center">
                                        {getRankIcon(rank) || (
                                            <span className="text-lg font-bold text-muted-foreground">
                                                #{rank}
                                            </span>
                                        )}
                                    </div>

                                    {/* Avatar */}
                                    <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center text-sm font-bold text-primary overflow-hidden">
                                        {leader.avatar_url ? (
                                            <img
                                                src={leader.avatar_url}
                                                alt={leader.display_name}
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            getInitials(leader.display_name)
                                        )}
                                    </div>

                                    {/* Info */}
                                    <div className="flex-1">
                                        <p className="font-semibold">
                                            {leader.display_name}
                                            {isCurrentUser && (
                                                <span className="ml-2 text-xs bg-primary/20 text-primary px-2 py-0.5 rounded-full">
                                                    You
                                                </span>
                                            )}
                                        </p>
                                        <p className="text-sm text-muted-foreground">
                                            Level {leader.current_level} · {leader.total_xp.toLocaleString()} XP
                                        </p>
                                    </div>
                                </div>
                            </GlassCard>
                        );
                    })
                )}
            </div>

            <BottomNav />
        </div>
    );
};

export default Leaderboard;
