import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTheme } from "next-themes";
import { useAuth } from "@/hooks/useAuth";
import { useNotifications } from "@/hooks/useNotifications";
import { useAudioCoaching } from "@/hooks/useAudioCoaching";
import { GlassCard } from "@/components/pulse/GlassCard";
import { GlowButton } from "@/components/pulse/GlowButton";
import { PageHeader } from "@/components/pulse/PageHeader";
import { PageAmbient } from "@/components/pulse/PageAmbient";
import { SectionLabel } from "@/components/pulse/SectionLabel";
import { supabase } from "@/integrations/supabase/client";
import {
  User, Barbell, Bell, ArrowCounterClockwise, CaretRight,
  DownloadSimple, BellSlash, Globe, Timer, Scales, Hammer, SpeakerHigh, SpeakerSlash,
  Trophy, Warning, Sun, Moon, ShieldStar, Export, Trash, FileText, Lock,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { NativeSettings, AndroidSettings } from "capacitor-native-settings";
import { isNative } from "@/services/nativePush";
import { exportMyData } from "@/lib/dataExport";
import { DeleteAccountDialog } from "@/components/pulse/DeleteAccountDialog";

const COMMON_TIMEZONES = [
  { value: "America/New_York", label: "Eastern Time (ET)" },
  { value: "America/Chicago", label: "Central Time (CT)" },
  { value: "America/Denver", label: "Mountain Time (MT)" },
  { value: "America/Los_Angeles", label: "Pacific Time (PT)" },
  { value: "America/Anchorage", label: "Alaska Time (AKT)" },
  { value: "Pacific/Honolulu", label: "Hawaii Time (HT)" },
  { value: "Europe/London", label: "London (GMT/BST)" },
  { value: "Europe/Paris", label: "Paris (CET/CEST)" },
  { value: "Europe/Berlin", label: "Berlin (CET/CEST)" },
  { value: "Asia/Tokyo", label: "Tokyo (JST)" },
  { value: "Asia/Shanghai", label: "Shanghai (CST)" },
  { value: "Asia/Dubai", label: "Dubai (GST)" },
  { value: "Asia/Singapore", label: "Singapore (SGT)" },
  { value: "Australia/Sydney", label: "Sydney (AEST/AEDT)" },
  { value: "Africa/Lagos", label: "Lagos (WAT)" },
  { value: "Africa/Johannesburg", label: "Johannesburg (SAST)" },
];

const Settings = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { resolvedTheme, setTheme } = useTheme();
  const { isSupported, permission, isSubscribed, subscribeToPush, unsubscribeFromPush } = useNotifications();
  const { enabled: audioCoachingEnabled, setEnabled: setAudioCoachingEnabled, isSupported: audioSupported } = useAudioCoaching();
  const [notifications, setNotifications] = useState(false);
  const [timezone, setTimezone] = useState<string>("");
  const [defaultRestTime, setDefaultRestTime] = useState<number>(30);
  const [isAdmin, setIsAdmin] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      const result = await exportMyData();
      toast.success(result === "downloaded" ? "Your data was downloaded." : "Choose where to save your data.");
    } catch (e) {
      // The share sheet being dismissed is not an error
      if (e instanceof Error && /cancel|dismiss/i.test(e.message)) return;
      toast.error("Couldn't export your data. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    setNotifications(isSubscribed);
    if (user) fetchUserSettings();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the trigger changes; the helper it calls is re-created every render, so listing it would refetch on every render
  }, [isSubscribed, user]);

  useEffect(() => {
    if (!user) return;
    supabase.rpc("am_i_admin").then(({ data }) => setIsAdmin(!!data));
  }, [user]);

  const fetchUserSettings = async () => {
    const { data } = await supabase
      .from("profiles")
      .select("timezone, default_rest_time")
      .eq("user_id", user?.id)
      .single();

    if (data) {
      setTimezone(data.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone);
      setDefaultRestTime(data.default_rest_time ?? 30);
    }
  };

  const handleAudioCoachingChange = async (checked: boolean) => {
    setAudioCoachingEnabled(checked);
    await supabase.from("profiles").update({ audio_coaching_enabled: checked }).eq("user_id", user?.id);
  };

  const handleRestTimeChange = async (value: string) => {
    const time = parseInt(value);
    setDefaultRestTime(time);
    const { error } = await supabase.from("profiles").update({ default_rest_time: time }).eq("user_id", user?.id);
    if (error) toast.error("Failed to update rest time");
    else toast.success("Rest time updated");
  };

  const handleTimezoneChange = async (value: string) => {
    setTimezone(value);
    const { error } = await supabase.from("profiles").update({ timezone: value }).eq("user_id", user?.id);
    if (error) toast.error("Failed to update timezone");
    else toast.success("Timezone updated");
  };

  const handleNotificationToggle = async (enabled: boolean) => {
    if (enabled) {
      const success = await subscribeToPush();
      if (success) {
        setNotifications(true);
        toast.success("Push notifications enabled!");
      } else {
        toast.error(permission === "denied"
          ? "Notifications are blocked — enable them in your device/app settings."
          : "Failed to enable notifications. Please try again.");
      }
    } else {
      const success = await unsubscribeFromPush();
      if (success) { setNotifications(false); toast.success("Notifications disabled"); }
    }
  };

  const openNotificationSettings = () => {
    if (isNative()) {
      NativeSettings.openAndroid({ option: AndroidSettings.AppNotification }).catch(() => {
        toast.error("Couldn't open system settings");
      });
    } else {
      toast.info("Enable notifications for this site in your browser's settings.");
    }
  };

  const handleResetWeekData = async () => {
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());
    weekStart.setHours(0, 0, 0, 0);

    const { error } = await supabase
      .from("workouts")
      .delete()
      .eq("user_id", user?.id)
      .gte("scheduled_for", weekStart.toISOString().split("T")[0])
      .eq("is_completed", false);

    if (error) toast.error("Failed to reset week");
    else toast.success("This week's unfinished workouts cleared");
  };

  const SettingRow = ({ icon: Icon, iconColor = "text-primary", title, subtitle, children }: {
    icon: React.ElementType; iconColor?: string; title: string; subtitle?: string; children?: React.ReactNode;
  }) => (
    <div className="flex items-center gap-3">
      <div className="p-2 rounded-lg bg-muted flex-shrink-0">
        <Icon className={`w-4 h-4 ${iconColor}`} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-sm">{title}</p>
        {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
      </div>
      {children}
    </div>
  );

  return (
    <div className="min-h-screen bg-background px-4 py-8 pb-12">
      <PageAmbient variant="warm" />
      <div className="max-w-md mx-auto space-y-6">

        {/* Header */}
        <PageHeader title="Settings" />

        {/* Account */}
        <div className="animate-slide-up" style={{ animationDelay: "60ms" }}>
          <SectionLabel>Account</SectionLabel>
          <GlassCard className="space-y-4">
            <SettingRow icon={User} title="Email" subtitle={user?.email} />
          </GlassCard>
        </div>

        {/* App */}
        <div className="animate-slide-up" style={{ animationDelay: "100ms" }}>
          <SectionLabel>App</SectionLabel>
          <GlassCard hover onClick={() => navigate("/install")} className="cursor-pointer">
            <SettingRow icon={DownloadSimple} title="Install PULSE" subtitle="Add to your home screen">
              <CaretRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            </SettingRow>
          </GlassCard>
        </div>

        {/* Appearance */}
        <div className="animate-slide-up" style={{ animationDelay: "115ms" }}>
          <SectionLabel>Appearance</SectionLabel>
          <GlassCard>
            <SettingRow
              icon={resolvedTheme === "dark" ? Moon : Sun}
              title="Dark mode"
              subtitle={resolvedTheme === "dark" ? "Electric Midnight" : "Light"}
            >
              <Switch
                checked={resolvedTheme === "dark"}
                onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")}
              />
            </SettingRow>
          </GlassCard>
        </div>

        {/* Admin (only rendered for accounts in admin_users) */}
        {isAdmin && (
          <div className="animate-slide-up" style={{ animationDelay: "125ms" }}>
            <SectionLabel>Admin</SectionLabel>
            <GlassCard hover onClick={() => navigate("/admin")} className="cursor-pointer">
              <SettingRow icon={ShieldStar} iconColor="text-rose-400" title="Admin Panel" subtitle="Manage SSS rank grants">
                <CaretRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              </SettingRow>
            </GlassCard>
          </div>
        )}

        {/* Tools */}
        <div className="animate-slide-up" style={{ animationDelay: "130ms" }}>
          <SectionLabel>Tools</SectionLabel>
          <div className="grid grid-cols-2 gap-3">
            <GlassCard hover onClick={() => navigate("/workout-builder")} className="cursor-pointer">
              <SettingRow icon={Hammer} title="Builder" subtitle="Custom workouts" />
            </GlassCard>
            <GlassCard hover onClick={() => navigate("/measurements")} className="cursor-pointer">
              <SettingRow icon={Scales} iconColor="text-accent" title="Body" subtitle="Measurements" />
            </GlassCard>
            <GlassCard hover onClick={() => navigate("/leaderboard")} className="cursor-pointer col-span-2">
              <SettingRow icon={Trophy} iconColor="text-amber-400" title="Global Leaderboard" subtitle="See how you rank against everyone">
                <CaretRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              </SettingRow>
            </GlassCard>
          </div>
        </div>

        {/* Workout Preferences */}
        <div className="animate-slide-up" style={{ animationDelay: "160ms" }}>
          <SectionLabel>Workout Preferences</SectionLabel>
          <GlassCard hover onClick={() => navigate("/onboarding")} className="cursor-pointer">
            <SettingRow icon={Barbell} title="Update Preferences" subtitle="Fitness level, goals, location">
              <CaretRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            </SettingRow>
          </GlassCard>
        </div>

        {/* Rest Timer */}
        <div className="animate-slide-up" style={{ animationDelay: "190ms" }}>
          <SectionLabel>Rest Timer</SectionLabel>
          <GlassCard>
            <SettingRow icon={Timer} title="Default rest time" subtitle="Between sets">
              <Select value={defaultRestTime.toString()} onValueChange={handleRestTimeChange}>
                <SelectTrigger className="w-[90px] h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[15, 30, 45, 60, 90, 120].map((s) => (
                    <SelectItem key={s} value={s.toString()}>{s}s</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </SettingRow>
          </GlassCard>
        </div>

        {/* Audio Coaching */}
        <div className="animate-slide-up" style={{ animationDelay: "210ms" }}>
          <SectionLabel>Audio Coaching</SectionLabel>
          <GlassCard>
            <SettingRow
              icon={audioSupported ? SpeakerHigh : SpeakerSlash}
              iconColor={audioSupported ? "text-primary" : "text-muted-foreground"}
              title="Voice coaching"
              subtitle={audioSupported ? "Announcements during workouts" : "Not supported in this browser"}
            >
              <Switch checked={audioCoachingEnabled} onCheckedChange={handleAudioCoachingChange} disabled={!audioSupported} />
            </SettingRow>
          </GlassCard>
        </div>

        {/* Timezone */}
        <div className="animate-slide-up" style={{ animationDelay: "230ms" }}>
          <SectionLabel>Timezone</SectionLabel>
          <GlassCard>
            <SettingRow icon={Globe} title="Your timezone" subtitle="For notification timing">
              <Select value={timezone} onValueChange={handleTimezoneChange}>
                <SelectTrigger className="w-[150px] h-8 text-xs">
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  {COMMON_TIMEZONES.map((tz) => (
                    <SelectItem key={tz.value} value={tz.value}>{tz.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </SettingRow>
          </GlassCard>
        </div>

        {/* Notifications */}
        <div className="animate-slide-up" style={{ animationDelay: "250ms" }}>
          <SectionLabel>Notifications</SectionLabel>
          <GlassCard>
            <SettingRow
              icon={isSupported ? Bell : BellSlash}
              iconColor={isSupported ? "text-primary" : "text-muted-foreground"}
              title="Workout reminders"
              subtitle={
                !isSupported ? "Not supported in this browser"
                : permission === "denied" ? "Blocked at the system level"
                : "Get notified on workout days"
              }
            >
              {permission === "denied" ? (
                <GlowButton variant="secondary" size="sm" onClick={openNotificationSettings}>
                  Open Settings
                </GlowButton>
              ) : (
                <Switch checked={notifications} onCheckedChange={handleNotificationToggle} disabled={!isSupported} />
              )}
            </SettingRow>
          </GlassCard>
        </div>

        {/* Data */}
        <div className="animate-slide-up" style={{ animationDelay: "270ms" }}>
          <SectionLabel>Data</SectionLabel>
          <GlassCard>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button className="w-full">
                  <SettingRow
                    icon={ArrowCounterClockwise}
                    iconColor="text-destructive"
                    title="Clear this week's workouts"
                    subtitle="Removes unfinished workouts scheduled for this week"
                  >
                    <Warning className="w-4 h-4 text-destructive flex-shrink-0" />
                  </SettingRow>
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Clear this week's workouts?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will delete all unfinished workouts scheduled for this week. Completed workouts and your history are not affected.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleResetWeekData} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                    Clear
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </GlassCard>
        </div>

        {/* Privacy & data rights */}
        <div className="animate-slide-up" style={{ animationDelay: "300ms" }}>
          <SectionLabel>Privacy &amp; account</SectionLabel>
          <GlassCard className="space-y-4">
            <button className="w-full text-left" onClick={handleExport} disabled={exporting}>
              <SettingRow
                icon={Export}
                title="Download my data"
                subtitle={exporting ? "Preparing your data..." : "Everything Pulse XP holds about you, as a file"}
              >
                <CaretRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              </SettingRow>
            </button>
            <button className="w-full text-left" onClick={() => navigate("/privacy")}>
              <SettingRow icon={Lock} title="Privacy Policy" subtitle="What we collect and why">
                <CaretRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              </SettingRow>
            </button>
            <button className="w-full text-left" onClick={() => navigate("/terms")}>
              <SettingRow icon={FileText} title="Terms of Service">
                <CaretRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              </SettingRow>
            </button>
            <button className="w-full text-left" onClick={() => setDeleteOpen(true)}>
              <SettingRow
                icon={Trash}
                iconColor="text-destructive"
                title="Delete my account"
                subtitle="Permanently erase your account and all data"
              >
                <CaretRight className="w-4 h-4 text-destructive flex-shrink-0" />
              </SettingRow>
            </button>
          </GlassCard>
        </div>
        <DeleteAccountDialog open={deleteOpen} onOpenChange={setDeleteOpen} />

        {/* App Info */}
        <div className="text-center pt-4 animate-fade-in" style={{ animationDelay: "400ms" }}>
          <p className="text-xs text-muted-foreground">PULSE XP · v1.1</p>
          <p className="text-xs text-muted-foreground/50 mt-1">Train · Track · Level Up</p>
        </div>

      </div>
    </div>
  );
};

export default Settings;
