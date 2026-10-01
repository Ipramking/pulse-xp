import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { BottomNav } from "@/components/pulse/BottomNav";
import { GlassCard } from "@/components/pulse/GlassCard";
import { GlowButton } from "@/components/pulse/GlowButton";
import { PageAmbient } from "@/components/pulse/PageAmbient";
import { PageHeader } from "@/components/pulse/PageHeader";
import { SectionLabel } from "@/components/pulse/SectionLabel";
import { SkeletonCard } from "@/components/pulse/SkeletonCard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { useFriends } from "@/hooks/useFriends";
import { useLeaderboard } from "@/hooks/useLeaderboard";
import { getHunterRank } from "@/lib/rank";
import { getPlayerClass } from "@/lib/playerClass";
import { useChallenges } from "@/hooks/useChallenges";
import {
  Trophy, Users, Target, UserPlus, Check, X, Fire, Medal,
  Crown, CircleNotch, Plus, Calendar, Bell, ShareNetwork, Globe, Lock,
  CaretRight, DotsThreeVertical, Trash,
} from "@phosphor-icons/react";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { format, addDays, startOfWeek, isAfter } from "date-fns";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const shouldShowResetNotification = (): boolean => {
  const lastNotified = localStorage.getItem("leaderboard_reset_notified");
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  if (!lastNotified) return true;
  return isAfter(weekStart, new Date(lastNotified));
};

const markResetNotified = () => {
  localStorage.setItem("leaderboard_reset_notified", new Date().toISOString());
};

// ── Shared sub-components ──────────────────────────────────────────────────────

const UserAvatar = ({ src, name, size = "md" }: { src?: string; name: string; size?: "sm" | "md" | "lg" }) => {
  const sizes = { sm: "w-8 h-8", md: "w-10 h-10", lg: "w-14 h-14" };
  return (
    <Avatar className={cn(sizes[size], "border border-border/60")}>
      <AvatarImage src={src} />
      <AvatarFallback className="bg-primary/10 text-primary font-semibold text-sm">
        {name.charAt(0).toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );
};

const EmptyState = ({ icon: Icon, title, subtitle }: { icon: React.ElementType; title: string; subtitle?: string }) => (
  <GlassCard className="text-center py-12 space-y-3">
    <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center mx-auto">
      <Icon className="w-7 h-7 text-muted-foreground" />
    </div>
    <div>
      <p className="font-semibold">{title}</p>
      {subtitle && <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>}
    </div>
  </GlassCard>
);

// ── Main component ─────────────────────────────────────────────────────────────

const Social = () => {
  const {
    friends, pendingRequests, loading: friendsLoading,
    searchUsers, sendFriendRequest, acceptFriendRequest,
    declineFriendRequest, getUserStats, removeFriend,
  } = useFriends();

  const { leaderboard, loading: leaderboardLoading, currentUserRank } = useLeaderboard();
  const {
    challenges, publicChallenges, loading: challengesLoading,
    createChallenge, joinChallenge, leaveChallenge, deleteChallenge,
    copyShareLink, claimReward,
  } = useChallenges();

  const [friendSearch, setFriendSearch] = useState("");
  const [friendResults, setFriendResults] = useState<Array<{ userId: string; displayName: string; avatarUrl?: string }>>([]);
  const [friendSearching, setFriendSearching] = useState(false);
  const [addFriendOpen, setAddFriendOpen] = useState(false);
  const [requestsOpen, setRequestsOpen] = useState(false);
  const [createChallengeOpen, setCreateChallengeOpen] = useState(false);
  const [creatingChallenge, setCreatingChallenge] = useState(false);
  const [challengeTab, setChallengeTab] = useState<"my" | "public">("my");
  const [tabsValue, setTabsValue] = useState("leaderboard");
  const [profilePreview, setProfilePreview] = useState<{
    userId: string; displayName: string; avatarUrl?: string;
    currentStreak?: number; totalXp?: number; currentLevel?: number;
    fitnessLevel?: string; weeklyXp?: number; gatesCompleted?: number;
    goals?: string[] | null; workoutGoal?: string | null;
  } | null>(null);
  const [challengeInviteeId, setChallengeInviteeId] = useState<string | null>(null);
  const [newChallenge, setNewChallenge] = useState({
    title: "", description: "",
    challengeType: "workouts" as "workouts" | "streak" | "xp" | "duration",
    targetValue: 5,
    startDate: format(new Date(), "yyyy-MM-dd"),
    endDate: format(addDays(new Date(), 7), "yyyy-MM-dd"),
    isPublic: false,
  });

  useEffect(() => {
    if (profilePreview?.userId) {
      getUserStats(profilePreview.userId).then(stats => {
        if (stats) setProfilePreview(prev => prev ? { ...prev, ...stats } : null);
      });
    }
  }, [profilePreview?.userId, getUserStats]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (friendSearch.trim().length >= 2) {
        setFriendSearching(true);
        searchUsers(friendSearch).then(r => { setFriendResults(r); setFriendSearching(false); });
      } else {
        setFriendResults([]);
      }
    }, 500);
    return () => clearTimeout(t);
  }, [friendSearch, searchUsers]);

  const handleAddFriend = async (userId: string, displayName: string) => {
    await sendFriendRequest(userId);
    toast.success(`Friend request sent to ${displayName}!`);
    setAddFriendOpen(false);
    setProfilePreview(null);
  };

  const handleCreateChallenge = async () => {
    if (!newChallenge.title.trim()) { toast.error("Please enter a challenge title"); return; }
    setCreatingChallenge(true);
    const result = await createChallenge({
      ...newChallenge,
      invitedUserIds: challengeInviteeId ? [challengeInviteeId] : undefined,
    });
    if (result) {
      toast.success("Challenge created!");
      setCreateChallengeOpen(false);
      setChallengeInviteeId(null);
      setNewChallenge({ title: "", description: "", challengeType: "workouts", targetValue: 5, startDate: format(new Date(), "yyyy-MM-dd"), endDate: format(addDays(new Date(), 7), "yyyy-MM-dd"), isPublic: false });
    }
    setCreatingChallenge(false);
  };

  const getChallengeTypeLabel = (type: string) =>
    ({ workouts: "Workouts", streak: "Days", xp: "XP", duration: "Minutes" }[type] ?? "");

  const getRankIcon = (rank: number) => {
    if (rank === 1) return <Crown className="w-5 h-5 text-yellow-400" />;
    if (rank === 2) return <Medal className="w-5 h-5 text-slate-400" />;
    if (rank === 3) return <Medal className="w-5 h-5 text-amber-600" />;
    return <span className="text-sm font-bold text-muted-foreground w-5 text-center">{rank}</span>;
  };

  const incomingRequests = pendingRequests.filter(r => !r.isOutgoing);
  const outgoingRequests = pendingRequests.filter(r => r.isOutgoing);

  return (
    <div className="min-h-screen bg-background px-4 pt-8 pb-28">
      <PageAmbient variant="primary" />

      <div className="max-w-md mx-auto space-y-5">

        {/* Header */}
        <div className="flex items-center justify-between animate-fade-in">
          <h1 className="text-2xl font-bold">Guild</h1>
          {pendingRequests.length > 0 && (
            <button
              onClick={() => setRequestsOpen(true)}
              className="relative min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-muted active:scale-95 transition-all"
            >
              <Bell className="w-5 h-5" />
              <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
                {pendingRequests.length}
              </span>
            </button>
          )}
        </div>

        {/* Tabs */}
        <Tabs value={tabsValue} onValueChange={setTabsValue} className="animate-slide-up">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="leaderboard" className="flex items-center gap-1.5 text-xs">
              <Trophy className="w-3.5 h-3.5" /> Global
            </TabsTrigger>
            <TabsTrigger value="friends" className="flex items-center gap-1.5 text-xs">
              <Users className="w-3.5 h-3.5" /> Friends
            </TabsTrigger>
            <TabsTrigger value="challenges" className="flex items-center gap-1.5 text-xs">
              <Target className="w-3.5 h-3.5" /> Gates
            </TabsTrigger>
          </TabsList>

          {/* ── Global Leaderboard ─────────────────────────────────────────── */}
          <TabsContent value="leaderboard" className="space-y-3 mt-4">
            {currentUserRank && (
              <GlassCard className="mystical-glow mystical-glow-primary">
                <div className="flex items-center justify-between relative z-10">
                  <div className="flex items-center gap-2">
                    {getRankIcon(currentUserRank)}
                    <div>
                      <p className="text-xs text-muted-foreground">Your rank</p>
                      <p className="text-xl font-bold">#{currentUserRank}</p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">Weekly XP</p>
                </div>
              </GlassCard>
            )}

            {leaderboardLoading ? (
              <div className="space-y-2">
                {[...Array(5)].map((_, i) => <SkeletonCard key={i} showAvatar lines={1} />)}
              </div>
            ) : leaderboard.length === 0 ? (
              <EmptyState icon={Trophy} title="No rankings yet" subtitle="Clear a quest to appear on the rankings" />
            ) : (
              <div className="space-y-2">
                {leaderboard.map((entry) => {
                  const mystical =
                    entry.rank === 1 ? "mystical-glow mystical-glow-gold" :
                    entry.rank === 2 ? "mystical-glow mystical-glow-silver" :
                    entry.rank === 3 ? "mystical-glow mystical-glow-bronze" : "";

                  return (
                    <GlassCard
                      key={entry.userId}
                      className={cn(
                        "transition-all duration-300 cursor-pointer",
                        entry.isCurrentUser && "ring-2 ring-primary/60",
                        mystical
                      )}
                      glow={entry.rank <= 3}
                      onClick={() => !entry.isCurrentUser && setProfilePreview({
                        userId: entry.userId, displayName: entry.displayName,
                        avatarUrl: entry.avatarUrl, currentStreak: entry.currentStreak,
                        totalXp: entry.totalXp, currentLevel: entry.currentLevel,
                        weeklyXp: entry.weeklyXp, goals: entry.goals, workoutGoal: entry.workoutGoal,
                      })}
                    >
                      <div className="flex items-center gap-3 relative z-10">
                        <div className="w-7 flex items-center justify-center flex-shrink-0">
                          {getRankIcon(entry.rank)}
                        </div>
                        <UserAvatar src={entry.avatarUrl} name={entry.displayName} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className={cn(
                              "font-semibold text-sm truncate",
                              entry.rank === 1 && "text-yellow-400",
                              entry.rank === 2 && "text-slate-300",
                              entry.rank === 3 && "text-amber-600",
                            )}>
                              {entry.displayName}{entry.isCurrentUser && " (You)"}
                            </p>
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-primary/15 text-primary flex-shrink-0">
                              {getHunterRank(entry.currentLevel, entry.specialRank).letter}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                            <span>{entry.workoutCount} workouts</span>
                            <span>·</span>
                            <Fire className="w-3 h-3 text-primary" />
                            <span>{entry.currentStreak}d</span>
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="text-base font-bold text-primary">{entry.weeklyXp}</p>
                          <p className="text-[10px] text-muted-foreground">XP / week</p>
                        </div>
                      </div>
                    </GlassCard>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* ── Friends ───────────────────────────────────────────────────── */}
          <TabsContent value="friends" className="space-y-4 mt-4">
            {/* Action buttons */}
            <div className="grid grid-cols-2 gap-3">
              {/* Find friends */}
              <Dialog open={addFriendOpen} onOpenChange={(o) => { setAddFriendOpen(o); if (!o) { setFriendSearch(""); setFriendResults([]); } }}>
                <DialogTrigger asChild>
                  <GlowButton className="w-full" variant="outline">
                    <UserPlus className="w-4 h-4 mr-2" /> Find Friends
                  </GlowButton>
                </DialogTrigger>
                <DialogContent className="bg-background border-border">
                  <DialogHeader>
                    <DialogTitle>Find Friends</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground uppercase tracking-wider">Search by name</Label>
                      <Input
                        placeholder="Type at least 2 characters…"
                        value={friendSearch}
                        onChange={(e) => setFriendSearch(e.target.value)}
                        className="bg-muted/60 border-border/60"
                      />
                    </div>

                    {friendSearching ? (
                      <div className="space-y-2">
                        <SkeletonCard showAvatar lines={1} />
                        <SkeletonCard showAvatar lines={1} />
                      </div>
                    ) : friendSearch.trim().length >= 2 && friendResults.length === 0 ? (
                      <div className="text-center py-6 text-muted-foreground text-sm">No users found.</div>
                    ) : (
                      <div className="space-y-2">
                        {friendResults.map((u) => (
                          <button
                            key={u.userId}
                            className="w-full glass-card p-3 flex items-center gap-3 text-left card-lift"
                            onClick={() => { setAddFriendOpen(false); setProfilePreview({ userId: u.userId, displayName: u.displayName, avatarUrl: u.avatarUrl }); }}
                          >
                            <UserAvatar src={u.avatarUrl} name={u.displayName} />
                            <div className="flex-1 min-w-0">
                              <p className="font-semibold text-sm truncate">{u.displayName}</p>
                              <p className="text-xs text-muted-foreground">Tap to view profile</p>
                            </div>
                            <CaretRight className="w-4 h-4 text-muted-foreground" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </DialogContent>
              </Dialog>

              {/* Friend requests */}
              <Dialog open={requestsOpen} onOpenChange={setRequestsOpen}>
                <DialogTrigger asChild>
                  <GlowButton className="w-full relative" variant="secondary">
                    <Bell className="w-4 h-4 mr-2" />
                    Requests
                    {pendingRequests.length > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
                        {pendingRequests.length}
                      </span>
                    )}
                  </GlowButton>
                </DialogTrigger>
                <DialogContent className="bg-background border-border">
                  <DialogHeader>
                    <DialogTitle>Friend Requests</DialogTitle>
                  </DialogHeader>
                  <Tabs defaultValue="received" className="mt-1">
                    <TabsList className="grid w-full grid-cols-2">
                      <TabsTrigger value="received" className="flex items-center gap-1.5 text-xs">
                        Received
                        {incomingRequests.length > 0 && (
                          <span className="ml-1 bg-primary text-primary-foreground text-[10px] rounded-full px-1.5 py-0.5 font-bold">
                            {incomingRequests.length}
                          </span>
                        )}
                      </TabsTrigger>
                      <TabsTrigger value="sent" className="flex items-center gap-1.5 text-xs">
                        Sent
                        {outgoingRequests.length > 0 && (
                          <span className="ml-1 bg-muted text-muted-foreground text-[10px] rounded-full px-1.5 py-0.5 font-bold">
                            {outgoingRequests.length}
                          </span>
                        )}
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="received" className="mt-4 space-y-2">
                      {incomingRequests.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground text-sm border border-border/40 border-dashed rounded-xl">
                          No incoming requests
                        </div>
                      ) : incomingRequests.map((req) => (
                        <div key={req.id} className="glass-card p-3 flex items-center gap-3">
                          <UserAvatar src={req.avatarUrl} name={req.displayName} />
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-sm truncate">{req.displayName}</p>
                            <p className="text-xs text-muted-foreground">wants to be friends</p>
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={() => acceptFriendRequest(req.id)}
                              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground active:scale-95 transition-all"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => declineFriendRequest(req.id)}
                              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl bg-muted text-muted-foreground hover:bg-destructive/10 hover:text-destructive active:scale-95 transition-all"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </TabsContent>

                    <TabsContent value="sent" className="mt-4 space-y-2">
                      {outgoingRequests.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground text-sm border border-border/40 border-dashed rounded-xl">
                          No pending sent requests
                        </div>
                      ) : outgoingRequests.map((req) => (
                        <div key={req.id} className="glass-card p-3 flex items-center gap-3">
                          <UserAvatar src={req.avatarUrl} name={req.displayName} />
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-sm truncate">{req.displayName}</p>
                            <p className="text-xs text-muted-foreground">Request pending</p>
                          </div>
                          <button
                            onClick={() => removeFriend(req.id)}
                            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl bg-muted text-muted-foreground hover:bg-destructive/10 hover:text-destructive active:scale-95 transition-all"
                            title="Cancel request"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </TabsContent>
                  </Tabs>
                </DialogContent>
              </Dialog>
            </div>

            {/* Profile preview dialog */}
            <Dialog open={!!profilePreview} onOpenChange={(o) => !o && setProfilePreview(null)}>
              <DialogContent className="bg-background border-border max-w-sm">
                <DialogHeader>
                  <DialogTitle>Profile</DialogTitle>
                </DialogHeader>
                {profilePreview && (
                  <div className="flex flex-col items-center gap-4 pt-2">
                    <UserAvatar src={profilePreview.avatarUrl} name={profilePreview.displayName} size="lg" />
                    <div className="text-center">
                      <h3 className="text-lg font-bold">{profilePreview.displayName}</h3>
                      <p className="text-sm text-muted-foreground mt-0.5">
                        {profilePreview.fitnessLevel
                          ? <span className="text-primary font-semibold uppercase tracking-wide text-xs">{profilePreview.fitnessLevel}</span>
                          : `Level ${profilePreview.currentLevel ?? 1}`}
                      </p>
                      {(() => {
                        const pc = getPlayerClass(profilePreview.goals, profilePreview.workoutGoal);
                        const PcIcon = pc.icon;
                        return (
                          <div className="flex items-center justify-center gap-1 mt-1">
                            <PcIcon className={cn("w-3.5 h-3.5", pc.color)} />
                            <span className={cn("text-xs font-medium", pc.color)}>{pc.name}</span>
                          </div>
                        );
                      })()}
                    </div>

                    <div className="grid grid-cols-3 gap-2 w-full">
                      <GlassCard className="!p-3 text-center">
                        <Fire className="w-4 h-4 mx-auto text-primary mb-1" />
                        <p className="text-lg font-bold">{profilePreview.currentStreak ?? 0}</p>
                        <p className="text-xs text-muted-foreground">Day Streak</p>
                      </GlassCard>
                      <GlassCard className="!p-3 text-center">
                        <Trophy className="w-4 h-4 mx-auto text-amber-400 mb-1" />
                        <p className="text-lg font-bold">{profilePreview.totalXp ?? profilePreview.weeklyXp ?? 0}</p>
                        <p className="text-xs text-muted-foreground">
                          {profilePreview.totalXp ? "Total XP" : "Weekly XP"}
                        </p>
                      </GlassCard>
                      <GlassCard className="!p-3 text-center">
                        <Target className="w-4 h-4 mx-auto text-primary mb-1" />
                        <p className="text-lg font-bold">{profilePreview.gatesCompleted ?? 0}</p>
                        <p className="text-xs text-muted-foreground">Gates Won</p>
                      </GlassCard>
                    </div>

                    {friends.find(f => f.friendId === profilePreview.userId) ? (
                      <div className="flex w-full gap-2">
                        <GlowButton className="flex-1" onClick={() => {
                          setProfilePreview(null);
                          setChallengeTab("my");
                          setTabsValue("challenges");
                          setCreateChallengeOpen(true);
                          setChallengeInviteeId(profilePreview.userId);
                          setNewChallenge(prev => ({ ...prev, title: `Challenge with ${profilePreview.displayName}`, description: "I'm challenging you to reach this goal!" }));
                        }}>
                          <Target className="w-4 h-4 mr-2" /> Challenge
                        </GlowButton>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <GlowButton variant="secondary" className="px-3">
                              <DotsThreeVertical className="w-4 h-4" />
                            </GlowButton>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive cursor-pointer"
                              onClick={() => {
                                const f = friends.find(f => f.friendId === profilePreview.userId);
                                if (f) { removeFriend(f.id); setProfilePreview(null); }
                              }}
                            >
                              <Trash className="w-4 h-4 mr-2" /> Unfriend
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    ) : (
                      <GlowButton className="w-full" onClick={() => handleAddFriend(profilePreview.userId, profilePreview.displayName)}>
                        <UserPlus className="w-4 h-4 mr-2" /> Add Friend
                      </GlowButton>
                    )}
                  </div>
                )}
              </DialogContent>
            </Dialog>

            {/* Friends list */}
            {friendsLoading ? (
              <div className="space-y-2">
                {[...Array(3)].map((_, i) => <SkeletonCard key={i} showAvatar lines={1} />)}
              </div>
            ) : friends.length === 0 ? (
              <EmptyState icon={Users} title="No friends yet" subtitle="Search for people you know and add them" />
            ) : (
              <div className="space-y-2">
                <SectionLabel>Your Friends ({friends.length})</SectionLabel>
                {friends.map((friend) => {
                  const expiringSoon = friend.lastWorkoutDate
                    ? friend.lastWorkoutDate === new Date(Date.now() - 86400000).toISOString().split("T")[0]
                    : false;

                  const streakColor = (friend.currentStreak ?? 0) >= 30 ? "text-primary"
                    : (friend.currentStreak ?? 0) >= 7 ? "text-primary/70"
                    : "text-muted-foreground";

                  return (
                    <button
                      key={friend.id}
                      className="w-full glass-card p-6 flex items-center gap-3 text-left card-lift group relative overflow-hidden"
                      onClick={() => setProfilePreview({
                        userId: friend.friendId, displayName: friend.displayName,
                        avatarUrl: friend.avatarUrl, currentStreak: friend.currentStreak,
                        totalXp: friend.totalXp, currentLevel: friend.currentLevel,
                        fitnessLevel: friend.fitnessLevel, weeklyXp: friend.weeklyXp,
                      })}
                    >
                      {friend.rank && (
                        <span className="absolute top-0 right-0 bg-primary/10 text-primary text-[10px] font-bold px-2 py-0.5 rounded-bl-lg">
                          #{friend.rank}
                        </span>
                      )}

                      <div className="relative">
                        <UserAvatar src={friend.avatarUrl} name={friend.displayName} />
                        {expiringSoon && (
                          <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-background border border-border flex items-center justify-center">
                            <Bell className="w-2.5 h-2.5 text-primary" />
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm truncate group-hover:text-primary transition-colors">
                          {friend.displayName}
                        </p>
                        <div className="flex items-center gap-3 mt-0.5">
                          {friend.fitnessLevel && (
                            <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 bg-primary/10 text-primary rounded-md">
                              {friend.fitnessLevel}
                            </span>
                          )}
                          <div className="flex items-center gap-1 text-xs">
                            <Fire className={cn("w-3 h-3", streakColor)} />
                            <span className={cn("font-semibold", streakColor)}>{friend.currentStreak ?? 0}</span>
                          </div>
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Trophy className="w-3 h-3 text-amber-400" />
                            <span>{friend.weeklyXp ?? 0} XP</span>
                          </div>
                          {!!friend.gatesCompleted && (
                            <div className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Target className="w-3 h-3 text-primary" />
                              <span>{friend.gatesCompleted}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <CaretRight className="w-4 h-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform flex-shrink-0" />
                    </button>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* ── Challenges ────────────────────────────────────────────────── */}
          <TabsContent value="challenges" className="space-y-4 mt-4">
            {/* Create challenge */}
            <Dialog open={createChallengeOpen} onOpenChange={setCreateChallengeOpen}>
              <DialogTrigger asChild>
                <GlowButton className="w-full">
                  <Plus className="w-4 h-4 mr-2" /> Open a Gate
                </GlowButton>
              </DialogTrigger>
              <DialogContent className="bg-background border-border">
                <DialogHeader>
                  <DialogTitle>New Gate</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground uppercase tracking-wider">Title</Label>
                    <Input placeholder="e.g. 7 Day Streak Challenge" value={newChallenge.title}
                      onChange={(e) => setNewChallenge({ ...newChallenge, title: e.target.value })}
                      className="bg-muted/60 border-border/60" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground uppercase tracking-wider">Type</Label>
                    <Select value={newChallenge.challengeType} onValueChange={(v) => setNewChallenge({ ...newChallenge, challengeType: v as any })}>
                      <SelectTrigger className="bg-muted/60 border-border/60"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="workouts">Complete Workouts</SelectItem>
                        <SelectItem value="streak">Maintain Streak</SelectItem>
                        <SelectItem value="xp">Earn XP</SelectItem>
                        <SelectItem value="duration">Total Minutes</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground uppercase tracking-wider">
                      Target ({getChallengeTypeLabel(newChallenge.challengeType)})
                    </Label>
                    <Input type="number" value={newChallenge.targetValue} className="bg-muted/60 border-border/60"
                      onChange={(e) => setNewChallenge({ ...newChallenge, targetValue: parseInt(e.target.value) || 0 })} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground uppercase tracking-wider">Start</Label>
                      <Input type="date" value={newChallenge.startDate} className="bg-muted/60 border-border/60"
                        onChange={(e) => setNewChallenge({ ...newChallenge, startDate: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground uppercase tracking-wider">End</Label>
                      <Input type="date" value={newChallenge.endDate} className="bg-muted/60 border-border/60"
                        onChange={(e) => setNewChallenge({ ...newChallenge, endDate: e.target.value })} />
                    </div>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <div className="flex items-center gap-2">
                      {newChallenge.isPublic
                        ? <Globe className="w-4 h-4 text-primary" />
                        : <Lock className="w-4 h-4 text-muted-foreground" />}
                      <span className="text-sm font-medium">
                        {newChallenge.isPublic ? "Public" : "Private"}
                      </span>
                    </div>
                    <Switch checked={newChallenge.isPublic} onCheckedChange={(c) => setNewChallenge({ ...newChallenge, isPublic: c })} />
                  </div>
                  <p className="text-xs text-muted-foreground -mt-2">
                    {newChallenge.isPublic ? "Anyone can discover and join" : "Only people with the share link can join"}
                  </p>
                  <GlowButton className="w-full" onClick={handleCreateChallenge} loading={creatingChallenge}>
                    Open Gate
                  </GlowButton>
                </div>
              </DialogContent>
            </Dialog>

            {/* My / Public toggle */}
            <div className="flex gap-2">
              {(["my", "public"] as const).map((t) => (
                <button key={t} onClick={() => setChallengeTab(t)}
                  className={cn(
                    "flex-1 py-2.5 px-4 rounded-xl text-sm font-semibold transition-all duration-200",
                    challengeTab === t
                      ? "bg-primary text-primary-foreground shadow-[0_0_12px_hsl(var(--primary)/0.3)]"
                      : "glass-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  {t === "public" && <Globe className="w-3.5 h-3.5 inline mr-1.5" />}
                  {t === "my" ? "My Gates" : "Public"}
                </button>
              ))}
            </div>

            <p className="text-[11px] text-muted-foreground text-center px-2">
              Everyone in a Gate works toward the same target — each hunter reaches it through their own personalized workouts, not an identical one.
            </p>

            {challengesLoading ? (
              <div className="space-y-3">
                <SkeletonCard lines={3} />
                <SkeletonCard lines={3} />
              </div>
            ) : challengeTab === "my" ? (
              challenges.length === 0
                ? <EmptyState icon={Target} title="No gates opened yet" subtitle="Open one and invite hunters" />
                : <div className="space-y-3">
                  {challenges.map((ch) => (
                    <GlassCard key={ch.id}>
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold text-sm truncate">{ch.title}</h3>
                              {ch.isPublic
                                ? <Globe className="w-3 h-3 text-primary flex-shrink-0" />
                                : <Lock className="w-3 h-3 text-muted-foreground flex-shrink-0" />}
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5">by {ch.creatorName}</p>
                          </div>
                          <span className="text-xs font-semibold text-primary flex-shrink-0 bg-primary/10 px-2 py-1 rounded-lg">
                            {ch.targetValue} {getChallengeTypeLabel(ch.challengeType)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>{format(new Date(ch.startDate), "MMM d")} — {format(new Date(ch.endDate), "MMM d")}</span>
                          {new Date(ch.endDate) < new Date() && ch.myStatus !== "completed" && (
                            <span className="text-destructive font-medium">· Ended</span>
                          )}
                        </div>

                        {ch.hasJoined && (
                          <div className="bg-muted/50 rounded-xl p-3 space-y-1.5">
                            <div className="flex justify-between text-xs">
                              <span className="text-muted-foreground">Your progress</span>
                              <span className="font-semibold">{ch.myProgress} / {ch.targetValue}</span>
                            </div>
                            <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                              <div
                                className="h-full bg-primary rounded-full transition-all duration-500"
                                style={{ width: `${Math.min(100, (ch.myProgress || 0) / ch.targetValue * 100)}%` }}
                              />
                            </div>
                          </div>
                        )}

                        <div className="flex items-center justify-between">
                          <div className="flex -space-x-1.5">
                            {ch.participants.slice(0, 5).map((p) => (
                              <Avatar key={p.id} className="w-6 h-6 border border-background">
                                <AvatarImage src={p.avatarUrl} />
                                <AvatarFallback className="text-[10px] bg-primary/10 text-primary">{p.displayName.charAt(0)}</AvatarFallback>
                              </Avatar>
                            ))}
                            {ch.participants.length > 5 && (
                              <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-[10px] font-bold border border-background">
                                +{ch.participants.length - 5}
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            {ch.hasJoined && (ch.myProgress || 0) >= ch.targetValue && ch.myStatus !== "completed" && (
                              <GlowButton size="sm" onClick={() => claimReward(ch.id)}>
                                Claim {ch.rewardXp ?? 100} XP
                              </GlowButton>
                            )}
                            {ch.isCreator && ch.shareCode && (
                              <button onClick={() => copyShareLink(ch.shareCode!)}
                                className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg hover:bg-muted text-muted-foreground transition-colors">
                                <ShareNetwork className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {ch.isCreator
                              ? <GlowButton variant="danger" size="sm" onClick={() => deleteChallenge(ch.id)}>Delete</GlowButton>
                              : ch.hasJoined
                              ? <GlowButton variant="secondary" size="sm" onClick={() => leaveChallenge(ch.id)}>Leave</GlowButton>
                              : <GlowButton size="sm" onClick={() => joinChallenge(ch.id)}>Join</GlowButton>}
                          </div>
                        </div>
                      </div>
                    </GlassCard>
                  ))}
                </div>
            ) : (
              publicChallenges.length === 0
                ? <EmptyState icon={Globe} title="No public gates" subtitle="Open one and make it public to appear here" />
                : <div className="space-y-3">
                  {publicChallenges.map((ch) => {
                    const isExpired = new Date(ch.endDate) < new Date();
                    return (
                    <GlassCard key={ch.id}>
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold text-sm truncate">{ch.title}</h3>
                              <Globe className="w-3 h-3 text-primary flex-shrink-0" />
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5">by {ch.creatorName}</p>
                          </div>
                          <span className="text-xs font-semibold text-primary flex-shrink-0 bg-primary/10 px-2 py-1 rounded-lg">
                            {ch.targetValue} {getChallengeTypeLabel(ch.challengeType)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>
                            {isExpired ? "Ended" : "Ends"} {format(new Date(ch.endDate), "MMM d")}
                          </span>
                        </div>

                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Users className="w-3.5 h-3.5" />
                            <span>{ch.participants.length} participant{ch.participants.length !== 1 ? "s" : ""}</span>
                          </div>
                          {ch.isCreator
                            ? <span className="text-xs text-primary font-semibold bg-primary/10 px-2 py-1 rounded-lg">Your gate</span>
                            : ch.hasJoined
                            ? <span className="text-xs text-primary font-semibold bg-primary/10 px-2 py-1 rounded-lg">Joined</span>
                            : isExpired
                            ? <span className="text-xs text-muted-foreground font-medium">Gate closed</span>
                            : <GlowButton size="sm" onClick={() => joinChallenge(ch.id)}>Join</GlowButton>}
                        </div>
                      </div>
                    </GlassCard>
                    );
                  })}
                </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
      <BottomNav />
    </div>
  );
};

export default Social;
