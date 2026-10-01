import { useMemo, useState } from "react";
import { CaretDown, Certificate, Medal, Trophy } from "@phosphor-icons/react";
import { useAuth } from "@/hooks/useAuth";
import { useFriends } from "@/hooks/useFriends";
import { useLeaderboard, LeaderboardEntry, LeaderboardPeriod } from "@/hooks/useLeaderboard";
import { seasonInfo, seasonLabel, useMySeasonResults, useSeasonBoard, SeasonDivision } from "@/hooks/useSeason";
import { getHunterRank } from "@/lib/rank";
import { getPlayerClass } from "@/lib/playerClass";
import { GlassCard } from "@/components/pulse/GlassCard";
import { SkeletonCard } from "@/components/pulse/SkeletonCard";
import { cn } from "@/lib/utils";

type Period = LeaderboardPeriod | "season";

const PERIOD_LABELS: Record<Period, string> = {
  weekly: "This Week",
  season: "Season",
  alltime: "All-Time",
};

const rankIcon = (rank: number) => {
  if (rank === 1) return <Trophy className="w-6 h-6 text-yellow-500" />;
  if (rank === 2) return <Medal className="w-6 h-6 text-gray-400" />;
  if (rank === 3) return <Certificate className="w-6 h-6 text-amber-700" />;
  return null;
};

const initials = (name: string) =>
  name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

interface Props {
  defaultPeriod?: Period;
  /** When given, expanded rows of other players show a "View profile" action. */
  onSelectUser?: (entry: LeaderboardEntry) => void;
}

/**
 * The one leaderboard in the app: used by the Hunter Rankings page and by the
 * Social tab (there used to be two diverging implementations).
 */
export const RankingsPanel = ({ defaultPeriod = "weekly", onSelectUser }: Props) => {
  const { user } = useAuth();
  const [period, setPeriod] = useState<Period>(defaultPeriod);
  const [division, setDivision] = useState<SeasonDivision>("open");
  const [friendsOnly, setFriendsOnly] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const isSeason = period === "season";
  const board = useLeaderboard(isSeason ? "weekly" : period, !isSeason);
  const seasonBoard = useSeasonBoard(division, isSeason);
  const { leaderboard, loading, currentUserRank } = isSeason ? seasonBoard : board;
  const { results: pastResults } = useMySeasonResults();
  const season = seasonInfo();
  const lastResults = pastResults.filter((r) => r.season_id === pastResults[0]?.season_id);
  const { friends } = useFriends();

  const friendIds = useMemo(() => new Set(friends.map((f) => f.friendId)), [friends]);
  const visible = useMemo(
    () => (friendsOnly ? leaderboard.filter((l) => friendIds.has(l.userId) || l.isCurrentUser) : leaderboard),
    [leaderboard, friendsOnly, friendIds],
  );
  const me = leaderboard.find((l) => l.isCurrentUser);

  return (
    <div className="space-y-4">
      {/* Period + friends filter */}
      <div className="flex items-center gap-2">
        <div className="flex-1 flex glass-card p-1 gap-1">
          {(Object.keys(PERIOD_LABELS) as Period[]).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={cn(
                "flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all",
                period === p ? "bg-primary text-primary-foreground" : "text-muted-foreground",
              )}
            >
              {PERIOD_LABELS[p]}
            </button>
          ))}
        </div>
        <button
          onClick={() => setFriendsOnly((v) => !v)}
          className={cn(
            "glass-card px-3 py-2 text-xs font-semibold transition-all flex-shrink-0",
            friendsOnly ? "bg-primary/15 text-primary border-primary/40" : "text-muted-foreground",
          )}
        >
          Friends
        </button>
      </div>

      {isSeason && (
        <>
          <div className="flex items-center gap-2">
            <div className="flex-1 flex glass-card p-1 gap-1">
              {(["open", "rookie"] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => setDivision(d)}
                  className={cn(
                    "flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all",
                    division === d ? "bg-primary/20 text-primary" : "text-muted-foreground",
                  )}
                >
                  {d === "open" ? "Open" : "Rookie"}
                </button>
              ))}
            </div>
          </div>
          <p className="text-xs text-muted-foreground px-1">
            {season.label} - {season.daysLeft} day{season.daysLeft === 1 ? "" : "s"} left.{" "}
            {division === "rookie"
              ? "Rookie: accounts made in the last 30 days of the season's start. "
              : "Open: everyone. "}
            Clear 4+ quests this month to rank. Top finishers earn XP and a badge.
          </p>
          {lastResults.length > 0 && (
            <GlassCard className="space-y-1">
              <p className="text-sm font-semibold">{seasonLabel(lastResults[0].season_id)} results</p>
              {lastResults.map((r) => (
                <p key={r.division} className="text-xs text-muted-foreground">
                  {r.division === "open" ? "Open" : "Rookie"}: #{r.rank}
                  {r.title ? ` - ${r.title}` : ""}
                  {r.reward_xp > 0 ? ` (+${r.reward_xp} XP)` : ""}
                </p>
              ))}
            </GlassCard>
          )}
        </>
      )}

      {/* Your standing */}
      {currentUserRank && me && (
        <GlassCard className="animate-slide-up mystical-glow mystical-glow-primary">
          <div className="flex items-center gap-3">
            <div className="text-2xl font-bold text-primary">#{currentUserRank}</div>
            <div className="flex-1">
              <p className="font-medium">Your Rank</p>
              <p className="text-sm text-muted-foreground">
                {period === "weekly"
                  ? `${me.weeklyXp} XP this week`
                  : isSeason
                    ? `${me.weeklyXp} XP this season`
                    : `${me.totalXp} XP total`}
              </p>
            </div>
          </div>
        </GlassCard>
      )}

      {loading ? (
        <div className="space-y-2">
          {[...Array(5)].map((_, i) => (
            <SkeletonCard key={i} showAvatar lines={1} />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <GlassCard className="text-center py-8">
          <Trophy className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground">{friendsOnly ? "No friends on the leaderboard yet" : "No data yet"}</p>
          <p className="text-sm text-muted-foreground mt-1">
            {friendsOnly
              ? "Add friends to compare progress"
              : isSeason
                ? "Nobody has cleared 4 quests this season yet - be first!"
                : "Complete workouts to appear on the leaderboard!"}
          </p>
        </GlassCard>
      ) : (
        visible.map((leader, index) => {
          const rankNum = index + 1;
          const isMe = leader.userId === user?.id;
          const hunterRank = getHunterRank(leader.currentLevel, leader.specialRank);
          const playerClass = getPlayerClass(leader.goals, leader.workoutGoal);
          const ClassIcon = playerClass.icon;
          const expanded = expandedId === leader.userId;

          return (
            <GlassCard
              key={leader.userId}
              className={cn(
                "animate-slide-up cursor-pointer transition-all",
                isMe && "ring-2 ring-primary mystical-glow mystical-glow-primary",
              )}
              style={{ animationDelay: `${Math.min(index, 12) * 30}ms` }}
              onClick={() => setExpandedId(expanded ? null : leader.userId)}
            >
              <div className="flex items-center gap-3">
                <div className="w-12 flex items-center justify-center">
                  {rankIcon(rankNum) || <span className="text-lg font-bold text-muted-foreground">#{rankNum}</span>}
                </div>

                <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center text-sm font-bold text-primary overflow-hidden flex-shrink-0">
                  {leader.avatarUrl ? (
                    <img src={leader.avatarUrl} alt={leader.displayName} className="w-full h-full object-cover" />
                  ) : (
                    initials(leader.displayName)
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="font-semibold truncate">
                      {leader.displayName}
                      {isMe && (
                        <span className="ml-2 text-xs bg-primary/20 text-primary px-2 py-0.5 rounded-full">You</span>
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
                      : isSeason
                        ? `${leader.weeklyXp.toLocaleString()} XP this season`
                        : `${leader.totalXp.toLocaleString()} XP`}
                  </p>
                </div>

                <CaretDown
                  className={cn("w-4 h-4 text-muted-foreground flex-shrink-0 transition-transform", expanded && "rotate-180")}
                />
              </div>

              {expanded && (
                <div className="mt-3 pt-3 border-t border-border/50 space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-center">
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
                  {onSelectUser && !isMe && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectUser(leader);
                      }}
                      className="w-full h-9 rounded-lg bg-primary/15 text-primary text-xs font-semibold active:scale-95 transition-all"
                    >
                      View profile
                    </button>
                  )}
                </div>
              )}
            </GlassCard>
          );
        })
      )}
    </div>
  );
};
