import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/pulse/PageHeader";
import { GlassCard } from "@/components/pulse/GlassCard";
import { GlowButton } from "@/components/pulse/GlowButton";
import { LevelBadge } from "@/components/pulse/LevelBadge";
import { AdminGates } from "@/components/pulse/AdminGates";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { MagnifyingGlass, ShieldStar, ClockCounterClockwise, CircleNotch } from "@phosphor-icons/react";
import { toast } from "sonner";

interface AdminUserRow {
  userId: string;
  displayName: string | null;
  avatarUrl: string | null;
  currentLevel: number;
  specialRank: "SS" | "SSS" | null;
}

interface AuditRow {
  id: string;
  user_id: string;
  granted_by: string;
  action: "grant" | "revoke";
  reason: string | null;
  created_at: string;
  userDisplayName: string;
  grantedByDisplayName: string;
}

const Admin = () => {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<AdminUserRow[]>([]);
  const [searching, setSearching] = useState(false);

  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(true);

  const [dialogUser, setDialogUser] = useState<AdminUserRow | null>(null);
  const [dialogAction, setDialogAction] = useState<"grant" | "revoke" | null>(null);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.rpc("am_i_admin");
      if (!data) {
        navigate("/home", { replace: true });
        return;
      }
      setIsAdmin(true);
      setChecking(false);
    })();
  }, [navigate]);

  const loadAudit = useCallback(async () => {
    setLoadingAudit(true);
    const { data, error } = await supabase.functions.invoke("admin-manage-sss", {
      body: { action: "list_audit" },
    });
    if (!error && data?.audit) setAudit(data.audit);
    setLoadingAudit(false);
  }, []);

  useEffect(() => {
    if (isAdmin) loadAudit();
  }, [isAdmin, loadAudit]);

  const handleSearch = async () => {
    if (!query.trim()) return;
    setSearching(true);
    const { data, error } = await supabase.functions.invoke("admin-manage-sss", {
      body: { action: "search_users", query: query.trim() },
    });
    setSearching(false);
    if (error) { toast.error("Search failed"); return; }
    setResults(data?.users ?? []);
  };

  const openDialog = (user: AdminUserRow, action: "grant" | "revoke") => {
    setDialogUser(user);
    setDialogAction(action);
    setReason("");
  };

  const confirmAction = async () => {
    if (!dialogUser || !dialogAction) return;
    setSubmitting(true);
    const { error } = await supabase.functions.invoke("admin-manage-sss", {
      body: { action: dialogAction, userId: dialogUser.userId, reason },
    });
    setSubmitting(false);
    if (error) { toast.error("Action failed"); return; }

    toast.success(dialogAction === "grant" ? "SSS granted" : "Special rank revoked");
    setDialogUser(null);
    setDialogAction(null);
    setResults((prev) =>
      prev.map((u) => u.userId === dialogUser.userId
        ? { ...u, specialRank: dialogAction === "grant" ? "SSS" : null }
        : u)
    );
    loadAudit();
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <CircleNotch className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAdmin) return null;

  return (
    <div className="min-h-screen bg-background px-4 py-8 pb-12">
      <div className="max-w-md mx-auto space-y-6">
        <PageHeader title="Admin" />

        <AdminGates />

        {/* Search + grant/revoke SSS */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <ShieldStar className="w-4 h-4" />
            SSS Rank Management
          </div>
          <div className="flex gap-2">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              placeholder="Search by display name..."
            />
            <GlowButton onClick={handleSearch} loading={searching} size="sm">
              <MagnifyingGlass className="w-4 h-4" />
            </GlowButton>
          </div>

          {results.map((u) => (
            <GlassCard key={u.userId} className="flex items-center gap-3">
              <LevelBadge level={u.currentLevel} specialRank={u.specialRank} size="sm" showLabel={false} />
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">{u.displayName || "Unnamed hunter"}</p>
                <p className="text-xs text-muted-foreground">
                  Level {u.currentLevel}{u.specialRank ? ` · ${u.specialRank}` : ""}
                </p>
              </div>
              {u.specialRank === "SSS" ? (
                <GlowButton variant="danger" size="sm" onClick={() => openDialog(u, "revoke")}>
                  Revoke
                </GlowButton>
              ) : (
                <GlowButton variant="secondary" size="sm" onClick={() => openDialog(u, "grant")}>
                  Grant SSS
                </GlowButton>
              )}
            </GlassCard>
          ))}
        </div>

        {/* Audit log */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <ClockCounterClockwise className="w-4 h-4" />
            Audit Log
          </div>
          {loadingAudit ? (
            <div className="h-16 bg-muted/40 rounded-xl animate-pulse" />
          ) : audit.length === 0 ? (
            <GlassCard><p className="text-sm text-muted-foreground text-center py-2">No grants or revokes yet</p></GlassCard>
          ) : (
            audit.map((a) => (
              <GlassCard key={a.id} className="text-sm">
                <p>
                  <span className="font-medium">{a.grantedByDisplayName}</span>{" "}
                  {a.action === "grant" ? "granted SSS to" : "revoked special rank from"}{" "}
                  <span className="font-medium">{a.userDisplayName}</span>
                </p>
                {a.reason && <p className="text-xs text-muted-foreground mt-1">"{a.reason}"</p>}
                <p className="text-[11px] text-muted-foreground mt-1">
                  {new Date(a.created_at).toLocaleString()}
                </p>
              </GlassCard>
            ))
          )}
        </div>
      </div>

      <Dialog open={!!dialogUser} onOpenChange={(open) => !open && setDialogUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {dialogAction === "grant" ? "Grant SSS Rank" : "Revoke Special Rank"}
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {dialogAction === "grant" ? "Granting" : "Revoking"} for{" "}
            <span className="font-medium text-foreground">{dialogUser?.displayName}</span>.
            This is recorded in the audit log.
          </p>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason (recommended)"
          />
          <DialogFooter>
            <GlowButton variant="secondary" onClick={() => setDialogUser(null)}>Cancel</GlowButton>
            <GlowButton onClick={confirmAction} loading={submitting}>Confirm</GlowButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Admin;
