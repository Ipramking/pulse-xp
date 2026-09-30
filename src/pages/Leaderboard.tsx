import { useState, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { BottomNav } from "@/components/pulse/BottomNav";
import { GlassCard } from "@/components/pulse/GlassCard";
import { useLeaderboard, LeaderboardPeriod } from "@/hooks/useLeaderboard";
import { useFriends } from "@/hooks/useFriends";
import { getHunterRank } from "@/lib/rank";
import { getPlayerClass } from "@/lib/playerClass";
import { Trophy, Medal, Certificate, Fire, CaretDown } from "@phosphor-icons/react";
import { PageAmbient } from "@/components/pulse/PageAmbient";
import { PageHeader } from "@/components/pulse/PageHeader";
import { SkeletonCard } from "@/components/pulse/SkeletonCard";
import { cn } from "@/lib/utils";

const Leaderboard = () => {
    const { user } = useAuth();
    const [period, setPeriod] = useState<LeaderboardPeriod>("alltime");
    const [friendsOnly, setFriendsOnly] = useState(false);
    const { leaderboard, loading, currentUserRank } = useLeaderboard(period);
    const { friends } = useFriends();
    const [expandedId, setExpandedId] = useState<string | null>(null);

    const friendIds = useMemo(() => new Set(friends.map((f) => f.friendId)), [friends]);
    const visibleLeaders = useMemo(() => {
        if (!friendsOnly) return leaderboard;
        return leaderboard.filter((l) => friendIds.has(l.userId) || l.isCurrentUser);
    }, [leaderboard, friendsOnly, friendIds]);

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
            <PageAmbient variant="secondary" />
            <PageHeader
              title="Hunter Rankings"
              subtitle={period === "weekly" ? "Top hunters this week" : "Top hunters all-time"}
              action={<Fire className="w-5 h-5 text-primary animate-pulse" />}
            />

            <div className="max-w-md mx-auto space-y-4">
                {/* Period + friends filter */}
                <div className="flex items-center gap-2">
                    <div className="flex-1 flex glass-card p-1 gap-1">
                        {(["weekly", "alltime"] as const).map((p) => (
                            <button
                                key={p}
                                onClick={() => setPeriod(p)}
                                className={cn(
                                    "flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all",
                                    period === p ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                                )}
                            >
                                {p === "weekly" ? "This Week" : "All-Time"}
                            </button>
                        ))}
                    </div>
                    <button
                        onClick={() => setFriendsOnly((v) => !v)}
                        className={cn(
                            "glass-card px-3 py-2 text-xs font-semibold transition-all flex-shrink-0",
                            friendsOnly ? "bg-primary/15 text-primary border-primary/40" : "text-muted-foreground"
                        )}
                    >
                        Friends
                    </button>
                </div>

                {/* User's Rank Card */}
                {currentUserRank && (
                    <GlassCard className="animate-slide-up mystical-glow mystical-glow-primary">
                        <div className="flex items-center gap-3">
                            <div className="text-2xl font-bold text-primary">#{currentUserRank}</div>
                            <div className="flex-1">
                                <p className="font-medium">Your Rank</p>
                                <p className="text-sm text-muted-foreground">
                                    {period === "weekly"
                                      ? `${leaderboard.find((l) => l.isCurrentUser)?.weeklyXp ?? 0} XP this week`
                                      : `${leaderboard.find((l) => l.isCurrentUser)?.totalXp ?? 0} XP total`}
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
                ) : visibleLeaders.length === 0 ? (
                    <GlassCard className="text-center py-8">
                        <Trophy className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                        <p className="text-muted-foreground">
                          {friendsOnly ? "No friends on the leaderboard yet" : "No data yet"}
                        </p>
                        <p className="text-sm text-muted-foreground mt-1">
                            {friendsOnly ? "Add friends to compare progress" : "Complete workouts to appear on the leaderboard!"}
                        </p>
                    </GlassCard>
                ) : (
                    visibleLeaders.map((leader, index) => {
                        const rankNum = index + 1;
                        const isCurrentUser = leader.userId === user?.id;
                        const hunterRank = getHunterRank(leader.currentLevel, leader.specialRank);
                        const playerClass = getPlayerClass(leader.goals, leader.workoutGoal);
                        const ClassIcon = playerClass.icon;
                        const isExpanded = expandedId === leader.userId;

                        return (
                            <GlassCard
                                key={leader.userId}
                                className={`animate-slide-up cursor-pointer transition-all ${isCurrentUser ? "ring-2 ring-primary mystical-glow mystical-glow-primary" : ""
                                    }`}
                                style={{ animationDelay: `${index * 30}ms` }}
                                onClick={() => setExpandedId(isExpanded ? null : leader.userId)}
                            >
                                <div className="flex items-center gap-3">
                                    {/* Rank */}
                                    <div className="w-12 flex items-center justify-center">
                                        {getRankIcon(rankNum) || (
                                            <span className="text-lg font-bold text-muted-foreground">
                                                #{rankNum}
                                            </span>
                                        )}
                                    </div>

                                    {/* Avatar */}
                                    <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center text-sm font-bold text-primary overflow-hidden">
                                        {leader.avatarUrl ? (
                                            <img
                                                src={leader.avatarUrl}
                                                alt={leader.displayName}
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            getInitials(leader.displayName)
                                        )}
                                    </div>

                                    {/* Info */}
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-1.5">
                                            <p className="font-semibold truncate">
                                                {leader.displayName}
                                                {isCurrentUser && (
                                                    <span className="ml-2 text-xs bg-primary/20 text-primary px-2 py-0.5 rounded-full">
                                                        You
                                                    </span>
                                                )}
                                            </p>
                                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-primary/15 text-primary flex-shrink-0">
                                                {hunterRank.letter}
                                            </span>
                                        </div>
                                        <p className="text-sm text-muted-foreground">
                                            Level {leader.currentLevel} ·{" "}
                                            {period === "weekly"
                                              ? `${leader.weeklyXp.toLocaleString()} XP this week`
                                              : `${leader.totalXp.toLocaleString()} XP`}
                                        </p>
                                    </div>

                                    <CaretDown className={cn(
                                        "w-4 h-4 text-muted-foreground flex-shrink-0 transition-transform",
                                        isExpanded && "rotate-180"
                                    )} />
                                </div>

                                {isExpanded && (
                                    <div className="mt-3 pt-3 border-t border-border/50 grid grid-cols-3 gap-2 text-center">
                                        <div>
                                            <ClassIcon className={cn("w-4 h-4 mx-auto mb-1", playerClass.color)} />
                                            <p className="text-xs font-semibold">{playerClass.name}</p>
                                            <p className="text-[10px] text-muted-foreground">Class</p>
                                        </div>
                                        <div>
                                            <p className="text-sm font-bold">{leader.workoutCount}</p>
                                            <p className="text-[10px] text-muted-foreground">Workouts</p>
                                        </div>
                                        <div>
                                            <p className="text-sm font-bold">{leader.currentStreak}d</p>
                                            <p className="text-[10px] text-muted-foreground">Streak</p>
                                        </div>
                                    </div>
                                )}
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
