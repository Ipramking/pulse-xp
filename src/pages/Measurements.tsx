import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { GlassCard } from "@/components/pulse/GlassCard";
import { GlowButton } from "@/components/pulse/GlowButton";
import { PageHeader } from "@/components/pulse/PageHeader";
import { PageAmbient } from "@/components/pulse/PageAmbient";
import { SectionLabel } from "@/components/pulse/SectionLabel";
import { SkeletonCard } from "@/components/pulse/SkeletonCard";
import { supabase } from "@/integrations/supabase/client";
import { Plus, Scales, Ruler, TrendUp, TrendDown, Minus } from "@phosphor-icons/react";
import { toast } from "sonner";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { format } from "date-fns";

interface Measurement {
  id: string;
  measured_at: string;
  weight: number | null;
  body_fat_percentage: number | null;
  measurements: {
    chest?: number;
    waist?: number;
    hips?: number;
    arms?: number;
    thighs?: number;
  };
  notes: string | null;
}

const Measurements = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [measurements, setMeasurements] = useState<Measurement[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form state
  const [weight, setWeight] = useState("");
  const [bodyFat, setBodyFat] = useState("");
  const [chest, setChest] = useState("");
  const [waist, setWaist] = useState("");
  const [hips, setHips] = useState("");
  const [arms, setArms] = useState("");
  const [thighs, setThighs] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    fetchMeasurements();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the trigger changes; the helper it calls is re-created every render, so listing it would refetch on every render
  }, [user]);

  const fetchMeasurements = async () => {
    if (!user) return;
    
    const { data } = await supabase
      .from("body_measurements")
      .select("*")
      .eq("user_id", user.id)
      .order("measured_at", { ascending: false })
      .limit(30);

    setMeasurements((data as Measurement[]) || []);
    setLoading(false);
  };

  const handleSave = async () => {
    if (!weight && !bodyFat && !chest && !waist && !hips && !arms && !thighs) {
      toast.error("Please enter at least one measurement");
      return;
    }

    setSaving(true);
    const measurementsData: Measurement["measurements"] = {};
    if (chest) measurementsData.chest = parseFloat(chest);
    if (waist) measurementsData.waist = parseFloat(waist);
    if (hips) measurementsData.hips = parseFloat(hips);
    if (arms) measurementsData.arms = parseFloat(arms);
    if (thighs) measurementsData.thighs = parseFloat(thighs);

    const { error } = await supabase.from("body_measurements").insert({
      user_id: user?.id,
      weight: weight ? parseFloat(weight) : null,
      body_fat_percentage: bodyFat ? parseFloat(bodyFat) : null,
      measurements: measurementsData,
      notes: notes || null,
    });

    if (error) {
      toast.error("Failed to save measurement");
    } else {
      toast.success("Measurement saved!");
      setShowAddForm(false);
      resetForm();
      fetchMeasurements();
    }
    setSaving(false);
  };

  const resetForm = () => {
    setWeight("");
    setBodyFat("");
    setChest("");
    setWaist("");
    setHips("");
    setArms("");
    setThighs("");
    setNotes("");
  };

  const getWeightTrend = () => {
    if (measurements.length < 2) return null;
    const latest = measurements[0]?.weight;
    const previous = measurements[1]?.weight;
    if (!latest || !previous) return null;
    return latest - previous;
  };

  const weightTrend = getWeightTrend();

  const weightChartData = measurements
    .filter((m) => m.weight)
    .slice(0, 14)
    .reverse()
    .map((m) => ({
      date: format(new Date(m.measured_at), "MMM d"),
      weight: m.weight,
    }));

  return (
    <div className="min-h-screen bg-background px-4 py-8 pb-24">
      <PageAmbient variant="success" />
      <div className="max-w-md mx-auto space-y-6">
        {/* Header */}
        <PageHeader
          title="Body Tracking"
          subtitle="Track your progress"
          action={
            <GlowButton size="sm" onClick={() => setShowAddForm(true)}>
              <Plus className="w-4 h-4" />
            </GlowButton>
          }
        />

        {/* Latest Stats */}
        {measurements.length > 0 && measurements[0].weight && (
          <div className="grid grid-cols-2 gap-3 animate-slide-up">
            <GlassCard>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Scales className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{measurements[0].weight}</p>
                  <div className="flex items-center gap-1 text-sm">
                    <span className="text-muted-foreground">kg</span>
                    {weightTrend !== null && (
                      <span className={weightTrend < 0 ? "text-green-500" : "text-red-500"}>
                        {weightTrend < 0 ? <TrendDown className="w-3 h-3" /> : <TrendUp className="w-3 h-3" />}
                        {Math.abs(weightTrend).toFixed(1)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </GlassCard>

            {measurements[0].body_fat_percentage && (
              <GlassCard>
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-accent/10">
                    <Ruler className="w-5 h-5 text-accent" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{measurements[0].body_fat_percentage}%</p>
                    <p className="text-sm text-muted-foreground">Body Fat</p>
                  </div>
                </div>
              </GlassCard>
            )}
          </div>
        )}

        {/* Weight Chart */}
        {weightChartData.length > 1 && (
          <GlassCard className="animate-slide-up" style={{ animationDelay: "100ms" }}>
            <h3 className="font-medium mb-4">Weight Trend</h3>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={weightChartData}>
                  <XAxis dataKey="date" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis 
                    fontSize={12} 
                    tickLine={false} 
                    axisLine={false}
                    domain={['dataMin - 2', 'dataMax + 2']}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="weight"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2}
                    dot={{ fill: "hsl(var(--primary))", strokeWidth: 0, r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>
        )}

        {/* Add Form */}
        {showAddForm && (
          <GlassCard className="animate-scale-in" glow>
            <h3 className="font-medium mb-4">Add Measurement</h3>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-muted-foreground">Weight (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-muted/50 border border-border focus:border-primary focus:outline-none"
                    placeholder="70.5"
                  />
                </div>
                <div>
                  <label className="text-sm text-muted-foreground">Body Fat %</label>
                  <input
                    type="number"
                    step="0.1"
                    value={bodyFat}
                    onChange={(e) => setBodyFat(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-muted/50 border border-border focus:border-primary focus:outline-none"
                    placeholder="15.0"
                  />
                </div>
              </div>

              <div className="border-t border-border pt-4">
                <p className="text-sm text-muted-foreground mb-3">Body Measurements (cm)</p>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-xs text-muted-foreground">Chest</label>
                    <input
                      type="number"
                      value={chest}
                      onChange={(e) => setChest(e.target.value)}
                      className="w-full px-2 py-1 rounded-lg bg-muted/50 border border-border text-center"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Waist</label>
                    <input
                      type="number"
                      value={waist}
                      onChange={(e) => setWaist(e.target.value)}
                      className="w-full px-2 py-1 rounded-lg bg-muted/50 border border-border text-center"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Hips</label>
                    <input
                      type="number"
                      value={hips}
                      onChange={(e) => setHips(e.target.value)}
                      className="w-full px-2 py-1 rounded-lg bg-muted/50 border border-border text-center"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Arms</label>
                    <input
                      type="number"
                      value={arms}
                      onChange={(e) => setArms(e.target.value)}
                      className="w-full px-2 py-1 rounded-lg bg-muted/50 border border-border text-center"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Thighs</label>
                    <input
                      type="number"
                      value={thighs}
                      onChange={(e) => setThighs(e.target.value)}
                      className="w-full px-2 py-1 rounded-lg bg-muted/50 border border-border text-center"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="text-sm text-muted-foreground">Notes (optional)</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-muted/50 border border-border focus:border-primary focus:outline-none"
                  placeholder="Morning, after workout..."
                />
              </div>

              <div className="flex gap-3">
                <GlowButton
                  variant="secondary"
                  className="flex-1"
                  onClick={() => {
                    setShowAddForm(false);
                    resetForm();
                  }}
                >
                  Cancel
                </GlowButton>
                <GlowButton className="flex-1" onClick={handleSave} loading={saving}>
                  Save
                </GlowButton>
              </div>
            </div>
          </GlassCard>
        )}

        {/* History */}
        <div className="space-y-3 animate-slide-up" style={{ animationDelay: "200ms" }}>
          <SectionLabel>History</SectionLabel>

          {loading ? (
            <SkeletonCard lines={3} />
          ) : measurements.length === 0 ? (
            <GlassCard className="text-center py-14 space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mx-auto">
                <Scales className="w-8 h-8 text-muted-foreground" />
              </div>
              <div>
                <p className="font-semibold text-base">No measurements yet</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Track your weight, body fat, and measurements to see your physical progress over time.
                </p>
              </div>
              <GlowButton size="sm" onClick={() => setShowAddForm(true)}>
                <Plus className="w-4 h-4 mr-1" /> Add First Measurement
              </GlowButton>
            </GlassCard>
          ) : (
            measurements.slice(0, 10).map((m) => (
              <GlassCard key={m.id}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">
                      {format(new Date(m.measured_at), "MMM d, yyyy")}
                    </p>
                    <div className="flex items-center gap-4 mt-1">
                      {m.weight && (
                        <span className="font-medium">{m.weight} kg</span>
                      )}
                      {m.body_fat_percentage && (
                        <span className="text-muted-foreground">{m.body_fat_percentage}% BF</span>
                      )}
                    </div>
                    {m.notes && (
                      <p className="text-xs text-muted-foreground mt-1">{m.notes}</p>
                    )}
                  </div>
                </div>
              </GlassCard>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default Measurements;
