import { FoodPhoto } from "@/components/pulse/FoodPhoto";
import { useState, useRef, useCallback, useEffect } from "react";
import { BottomNav } from "@/components/pulse/BottomNav";
import { PageAmbient } from "@/components/pulse/PageAmbient";
import { GlassCard } from "@/components/pulse/GlassCard";
import { GlowButton } from "@/components/pulse/GlowButton";
import { useFood, FoodLog, MEAL_TYPES } from "@/hooks/useFood";
import { analyzeFood, FoodAnalysis } from "@/services/ai";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
  Camera, UploadSimple, X, Check, CircleNotch, Fire, Trash,
  CaretDown, CaretUp, Plus, Sliders, Orange,
  Cow, Grains, Drop, Leaf, CaretLeft, CaretRight, PencilSimple,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Camera as NativeCamera, CameraResultType, CameraSource } from "@capacitor/camera";
import { isNative } from "@/services/nativePush";
import { dayBounds } from "@/lib/dayBounds";

const MEAL_LABELS: Record<typeof MEAL_TYPES[number], string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
};

const MEAL_ICONS: Record<typeof MEAL_TYPES[number], string> = {
  breakfast: "🌅",
  lunch: "☀️",
  dinner: "🌙",
  snack: "🍎",
};

const MacroPill = ({ label, value, unit, color, icon: Icon }: {
  label: string; value: number; unit: string; color: string; icon: React.ElementType;
}) => (
  <div className={cn("flex flex-col items-center p-2 rounded-xl", color)}>
    <Icon className="w-3 h-3 mb-0.5 opacity-70" />
    <span className="text-sm font-bold">{Math.round(value)}{unit}</span>
    <span className="text-[10px] opacity-60">{label}</span>
  </div>
);

// ── Analyse modal ──────────────────────────────────────────────────────────────
interface AnalyseModalProps {
  onClose: () => void;
  onSave: (log: Omit<FoodLog, "id" | "logged_at">) => Promise<boolean>;
}

const AnalyseModal = ({ onClose, onSave }: AnalyseModalProps) => {
  const { user } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<"pick" | "analysing" | "confirm" | "manual">("pick");
  const [preview, setPreview] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<FoodAnalysis | null>(null);
  const [mealType, setMealType] = useState<typeof MEAL_TYPES[number]>("snack");
  const [saving, setSaving] = useState(false);
  // manual-edit state
  const [manualName, setManualName] = useState("");
  const [manualCals, setManualCals] = useState("");
  const [manualProtein, setManualProtein] = useState("");
  const [manualCarbs, setManualCarbs] = useState("");
  const [manualFats, setManualFats] = useState("");

  const processDataUrl = useCallback(async (dataUrl: string) => {
    setPreview(dataUrl);
    setStep("analysing");

    // strip the data:image/jpeg;base64, prefix
    const base64 = dataUrl.split(",")[1];
    const result = await analyzeFood(base64);
    if (result) {
      setAnalysis(result);
      setStep("confirm");
    } else {
      setStep("pick");
      setPreview(null);
    }
  }, []);

  const processFile = useCallback(async (file: File) => {
    if (!file.type.startsWith("image/")) { toast.error("Please pick an image"); return; }
    const reader = new FileReader();
    reader.onload = (e) => processDataUrl(e.target?.result as string);
    reader.readAsDataURL(file);
  }, [processDataUrl]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  // Goes through @capacitor/camera rather than a bare <input capture> - its
  // plugin-call bridge survives the app process being killed while the system
  // camera is in the foreground (very common on Android under memory
  // pressure), which a raw web file input does not, so this was resetting
  // the whole app and losing the in-progress meal log.
  const handleTakePhoto = async () => {
    if (!isNative()) {
      fileRef.current?.click();
      return;
    }
    try {
      const photo = await NativeCamera.getPhoto({
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Camera,
        quality: 80,
      });
      if (photo.dataUrl) processDataUrl(photo.dataUrl);
    } catch {
      // user cancelled - nothing to do
    }
  };

  const uploadPhoto = async (dataUrl: string): Promise<string | null> => {
    if (!user) return null;
    try {
      const blob = await (await fetch(dataUrl)).blob();
      const path = `${user.id}/${Date.now()}.jpg`;
      const { error } = await supabase.storage.from("food-photos").upload(path, blob, { contentType: "image/jpeg" });
      if (error) return null;
      // Private bucket: store the object path; <FoodPhoto> signs it when shown
      return path;
    } catch { return null; }
  };

  const handleConfirmSave = async () => {
    if (!analysis) return;
    setSaving(true);
    const photoUrl = preview ? await uploadPhoto(preview) : null;
    const ok = await onSave({
      food_name: analysis.food_name,
      calories: analysis.calories,
      protein: analysis.protein,
      carbs: analysis.carbs,
      fats: analysis.fats,
      fiber: analysis.fiber,
      meal_type: mealType,
      photo_url: photoUrl,
      notes: null,
    });
    setSaving(false);
    if (ok) { toast.success("Meal logged!"); onClose(); }
  };

  const handleManualSave = async () => {
    if (!manualName || !manualCals) { toast.error("Name and calories are required"); return; }
    setSaving(true);
    const ok = await onSave({
      food_name: manualName,
      calories: parseInt(manualCals) || 0,
      protein: parseFloat(manualProtein) || 0,
      carbs: parseFloat(manualCarbs) || 0,
      fats: parseFloat(manualFats) || 0,
      fiber: 0,
      meal_type: mealType,
      photo_url: null,
      notes: null,
    });
    setSaving(false);
    if (ok) { toast.success("Meal logged!"); onClose(); }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md bg-background rounded-t-3xl p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        {/* header */}
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">
            {step === "pick" && "Log a Meal"}
            {step === "analysing" && "Analysing…"}
            {step === "confirm" && "Confirm Meal"}
            {step === "manual" && "Enter Manually"}
          </h2>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-muted">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* pick step */}
        {step === "pick" && (
          <div className="space-y-3">
            <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFileChange} />
            <GlowButton className="w-full" onClick={handleTakePhoto}>
              <Camera className="w-4 h-4 mr-2" /> Take Photo
            </GlowButton>
            <GlowButton variant="secondary" className="w-full" onClick={() => {
              const inp = document.createElement("input");
              inp.type = "file"; inp.accept = "image/*";
              inp.onchange = (e) => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) processFile(f); };
              inp.click();
            }}>
              <UploadSimple className="w-4 h-4 mr-2" /> Upload from Gallery
            </GlowButton>
            <button onClick={() => setStep("manual")} className="w-full text-sm text-muted-foreground hover:text-foreground py-2 transition-colors">
              Enter manually instead
            </button>
          </div>
        )}

        {/* analysing step */}
        {step === "analysing" && (
          <div className="flex flex-col items-center gap-4 py-8">
            {preview && <img src={preview} className="w-40 h-40 object-cover rounded-2xl opacity-60" alt="food" />}
            <CircleNotch className="w-8 h-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Gemini is analysing your food…</p>
          </div>
        )}

        {/* confirm step */}
        {step === "confirm" && analysis && (
          <div className="space-y-4">
            {preview && <img src={preview} className="w-full h-44 object-cover rounded-2xl" alt="food" />}

            <div>
              <p className="text-xs text-muted-foreground mb-1">Identified food</p>
              <p className="font-semibold text-lg">{analysis.food_name}</p>
              <p className="text-xs text-muted-foreground">{analysis.serving_size}</p>
            </div>

            {/* calories big */}
            <div className="flex items-center justify-center gap-2 py-3 rounded-2xl bg-primary/10">
              <Fire className="w-6 h-6 text-primary" />
              <span className="text-3xl font-bold text-primary">{analysis.calories}</span>
              <span className="text-muted-foreground text-sm">kcal</span>
            </div>

            {/* macros */}
            <div className="grid grid-cols-4 gap-2">
              <MacroPill label="Protein" value={analysis.protein} unit="g" color="bg-blue-500/10 text-blue-400" icon={Cow} />
              <MacroPill label="Carbs" value={analysis.carbs} unit="g" color="bg-amber-500/10 text-amber-400" icon={Grains} />
              <MacroPill label="Fats" value={analysis.fats} unit="g" color="bg-rose-500/10 text-rose-400" icon={Drop} />
              <MacroPill label="Fiber" value={analysis.fiber} unit="g" color="bg-green-500/10 text-green-400" icon={Leaf} />
            </div>

            {/* burn estimates */}
            <GlassCard className="!p-3 space-y-1">
              <p className="text-xs font-medium text-muted-foreground mb-2">To burn this off:</p>
              <div className="flex justify-between text-sm">
                <span>🚶 Walking</span><span className="font-medium">{analysis.burn_estimates.walking_minutes} min</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>🏃 Jogging</span><span className="font-medium">{analysis.burn_estimates.jogging_minutes} min</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>🔥 HIIT</span><span className="font-medium">{analysis.burn_estimates.hiit_minutes} min</span>
              </div>
            </GlassCard>

            {/* meal type selector */}
            <div>
              <p className="text-xs text-muted-foreground mb-2">Meal type</p>
              <div className="grid grid-cols-4 gap-2">
                {MEAL_TYPES.map((m) => (
                  <button key={m} onClick={() => setMealType(m)}
                    className={cn("py-2 rounded-xl text-xs font-medium transition-all", mealType === m ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80")}>
                    {MEAL_ICONS[m]} {MEAL_LABELS[m]}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-3">
              <GlowButton variant="secondary" className="flex-1" onClick={() => { setStep("pick"); setPreview(null); setAnalysis(null); }}>
                Retake
              </GlowButton>
              <GlowButton className="flex-1" onClick={handleConfirmSave} disabled={saving}>
                {saving ? <CircleNotch className="w-4 h-4 animate-spin" /> : <><Check className="w-4 h-4 mr-1" /> Save</>}
              </GlowButton>
            </div>
          </div>
        )}

        {/* manual step */}
        {step === "manual" && (
          <div className="space-y-4">
            <div className="space-y-3">
              {[
                { label: "Food name *", value: manualName, set: setManualName, type: "text", placeholder: "e.g. Jollof Rice" },
                { label: "Calories (kcal) *", value: manualCals, set: setManualCals, type: "number", placeholder: "0" },
                { label: "Protein (g)", value: manualProtein, set: setManualProtein, type: "number", placeholder: "0" },
                { label: "Carbs (g)", value: manualCarbs, set: setManualCarbs, type: "number", placeholder: "0" },
                { label: "Fats (g)", value: manualFats, set: setManualFats, type: "number", placeholder: "0" },
              ].map(({ label, value, set, type, placeholder }) => (
                <div key={label}>
                  <label className="text-xs text-muted-foreground">{label}</label>
                  <input
                    type={type}
                    value={value}
                    onChange={(e) => set(e.target.value)}
                    placeholder={placeholder}
                    className="mt-1 w-full bg-muted rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                  />
                </div>
              ))}
            </div>

            <div>
              <p className="text-xs text-muted-foreground mb-2">Meal type</p>
              <div className="grid grid-cols-4 gap-2">
                {MEAL_TYPES.map((m) => (
                  <button key={m} onClick={() => setMealType(m)}
                    className={cn("py-2 rounded-xl text-xs font-medium transition-all", mealType === m ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                    {MEAL_ICONS[m]} {MEAL_LABELS[m]}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-3">
              <GlowButton variant="secondary" className="flex-1" onClick={() => setStep("pick")}>Back</GlowButton>
              <GlowButton className="flex-1" onClick={handleManualSave} disabled={saving}>
                {saving ? <CircleNotch className="w-4 h-4 animate-spin" /> : <><Check className="w-4 h-4 mr-1" /> Save</>}
              </GlowButton>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ── Meal section ───────────────────────────────────────────────────────────────
const MealSection = ({ meal, logs, onDelete, onEdit }: {
  meal: typeof MEAL_TYPES[number];
  logs: FoodLog[];
  onDelete: (id: string) => void;
  onEdit: (log: FoodLog) => void;
}) => {
  const [open, setOpen] = useState(true);
  const total = logs.reduce((s, l) => s + l.calories, 0);

  return (
    <GlassCard className="space-y-2">
      <button className="w-full flex items-center justify-between" onClick={() => setOpen((o) => !o)}>
        <div className="flex items-center gap-2">
          <span className="text-lg">{MEAL_ICONS[meal]}</span>
          <span className="font-medium">{MEAL_LABELS[meal]}</span>
          {logs.length > 0 && <span className="text-xs text-muted-foreground">{total} kcal</span>}
        </div>
        {open ? <CaretUp className="w-4 h-4 text-muted-foreground" /> : <CaretDown className="w-4 h-4 text-muted-foreground" />}
      </button>

      {open && (
        logs.length === 0
          ? <p className="text-xs text-muted-foreground py-2">Nothing logged yet</p>
          : <div className="space-y-2 pt-1">
            {logs.map((log) => (
              <div key={log.id} className="flex items-center gap-3">
                <button onClick={() => onEdit(log)} className="flex items-center gap-3 flex-1 min-w-0 text-left">
                  {log.photo_url
                    ? <FoodPhoto src={log.photo_url} className="w-10 h-10 rounded-xl object-cover flex-shrink-0" alt={log.food_name} />
                    : <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center flex-shrink-0">
                        <Orange className="w-4 h-4 text-muted-foreground" />
                      </div>}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{log.food_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {log.calories} kcal · P{Math.round(Number(log.protein))}g · C{Math.round(Number(log.carbs))}g · F{Math.round(Number(log.fats))}g
                    </p>
                  </div>
                  <PencilSimple className="w-3.5 h-3.5 text-muted-foreground/50 flex-shrink-0" />
                </button>
                <button onClick={() => onDelete(log.id)} className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors flex-shrink-0">
                  <Trash className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
      )}
    </GlassCard>
  );
};

// ── Goal settings modal ────────────────────────────────────────────────────────
const GoalModal = ({ current, onSave, onClose }: { current: number; onSave: (v: number) => void; onClose: () => void }) => {
  const [value, setValue] = useState(String(current));
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
      <div className="w-full max-w-sm bg-background rounded-3xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Daily Calorie Goal</h2>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-muted"><X className="w-5 h-5" /></button>
        </div>
        <input type="number" value={value} onChange={(e) => setValue(e.target.value)}
          className="w-full bg-muted rounded-xl px-4 py-3 text-xl font-bold text-center outline-none focus:ring-2 focus:ring-primary/50" />
        <p className="text-xs text-center text-muted-foreground">Average adult needs 1800–2500 kcal/day</p>
        <div className="flex gap-3">
          <GlowButton variant="secondary" className="flex-1" onClick={onClose}>Cancel</GlowButton>
          <GlowButton className="flex-1" onClick={() => { onSave(parseInt(value) || 2000); onClose(); }}>Save</GlowButton>
        </div>
      </div>
    </div>
  );
};

// ── Edit entry modal ──────────────────────────────────────────────────────────
const EditLogModal = ({ log, onSave, onClose }: {
  log: FoodLog; onSave: (updates: Partial<FoodLog>) => Promise<void>; onClose: () => void;
}) => {
  const [name, setName] = useState(log.food_name);
  const [cals, setCals] = useState(String(log.calories));
  const [protein, setProtein] = useState(String(log.protein));
  const [carbs, setCarbs] = useState(String(log.carbs));
  const [fats, setFats] = useState(String(log.fats));
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    await onSave({
      food_name: name,
      calories: parseInt(cals) || 0,
      protein: parseFloat(protein) || 0,
      carbs: parseFloat(carbs) || 0,
      fats: parseFloat(fats) || 0,
    });
    setSaving(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
      <div className="w-full max-w-sm bg-background rounded-3xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Edit Entry</h2>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-muted"><X className="w-5 h-5" /></button>
        </div>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Food name"
          className="w-full bg-muted rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/50" />
        <div className="grid grid-cols-2 gap-3">
          <input type="number" value={cals} onChange={(e) => setCals(e.target.value)} placeholder="Calories"
            className="bg-muted rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/50" />
          <input type="number" value={protein} onChange={(e) => setProtein(e.target.value)} placeholder="Protein (g)"
            className="bg-muted rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/50" />
          <input type="number" value={carbs} onChange={(e) => setCarbs(e.target.value)} placeholder="Carbs (g)"
            className="bg-muted rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/50" />
          <input type="number" value={fats} onChange={(e) => setFats(e.target.value)} placeholder="Fats (g)"
            className="bg-muted rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/50" />
        </div>
        <div className="flex gap-3">
          <GlowButton variant="secondary" className="flex-1" onClick={onClose}>Cancel</GlowButton>
          <GlowButton className="flex-1" onClick={handleSave} disabled={saving}>
            {saving ? <CircleNotch className="w-4 h-4 animate-spin" /> : "Save"}
          </GlowButton>
        </div>
      </div>
    </div>
  );
};

// ── History strip ─────────────────────────────────────────────────────────────
interface DayTotal { date: string; calories: number; }

const HistoryStrip = ({ selectedDate, onSelect }: { selectedDate: string; onSelect: (date: string) => void }) => {
  const { user } = useAuth();
  const [days, setDays] = useState<DayTotal[]>([]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const dates: string[] = [];
      for (let i = 6; i >= 0; i--) {
        dates.push(new Date(Date.now() - i * 86400000).toLocaleDateString("en-CA"));
      }
      const { data } = await supabase
        .from("food_logs")
        .select("calories, logged_at")
        .eq("user_id", user.id)
        .gte("logged_at", dayBounds(dates[0]).start)
        .lte("logged_at", dayBounds(dates[dates.length - 1]).end);

      const totals = new Map<string, number>();
      (data ?? []).forEach((row) => {
        const d = new Date(row.logged_at).toLocaleDateString("en-CA");
        totals.set(d, (totals.get(d) || 0) + row.calories);
      });
      setDays(dates.map((date) => ({ date, calories: totals.get(date) || 0 })));
    })();
  }, [user, selectedDate]);

  if (days.length === 0) {
    return (
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {[...Array(7)].map((_, i) => (
          <div key={i} className="flex-shrink-0 w-14 h-[58px] rounded-xl bg-muted/40 animate-pulse" style={{ animationDelay: `${i * 60}ms` }} />
        ))}
      </div>
    );
  }

  return (
    <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
      {days.map(({ date, calories }) => {
        const d = new Date(`${date}T12:00:00`);
        const isSelected = date === selectedDate;
        const isToday = date === new Date().toLocaleDateString("en-CA");
        return (
          <button
            key={date}
            onClick={() => onSelect(date)}
            className={cn(
              "flex-shrink-0 w-14 py-2 rounded-xl flex flex-col items-center gap-0.5 transition-all",
              isSelected ? "bg-primary text-primary-foreground" : "glass-card text-muted-foreground"
            )}
          >
            <span className="text-[9px] font-semibold uppercase">
              {isToday ? "Today" : d.toLocaleDateString("en-US", { weekday: "short" })}
            </span>
            <span className="text-xs font-bold">{d.getDate()}</span>
            <span className="text-[9px]">{calories || "–"}</span>
          </button>
        );
      })}
    </div>
  );
};

// ── Main Diet page ─────────────────────────────────────────────────────────────
const TODAY = () => new Date().toLocaleDateString("en-CA");

const Diet = () => {
  const [selectedDate, setSelectedDate] = useState(TODAY());
  const isToday = selectedDate === TODAY();
  const { logs, byMeal, totals, calorieGoal, loading, addLog, deleteLog, updateLog, updateCalorieGoal } = useFood(selectedDate);
  const [showAnalyse, setShowAnalyse] = useState(false);
  const [showGoal, setShowGoal] = useState(false);
  const [editingLog, setEditingLog] = useState<FoodLog | null>(null);

  const remaining = calorieGoal - totals.calories;
  const progress = Math.min((totals.calories / calorieGoal) * 100, 100);
  const overBudget = totals.calories > calorieGoal;

  const handleDelete = async (id: string) => {
    const ok = await deleteLog(id);
    if (ok) toast.success("Entry removed");
  };

  const handleUpdate = async (updates: Partial<FoodLog>) => {
    if (!editingLog) return;
    const ok = await updateLog(editingLog.id, updates);
    if (ok) toast.success("Entry updated");
    else toast.error("Failed to update entry");
  };

  const shiftDay = (delta: number) => {
    const d = new Date(`${selectedDate}T12:00:00`);
    d.setDate(d.getDate() + delta);
    const next = d.toLocaleDateString("en-CA");
    if (next <= TODAY()) setSelectedDate(next);
  };

  return (
    <div className="min-h-screen bg-background pb-28 px-4 pt-8">
      <PageAmbient variant="secondary" />
      {showAnalyse && <AnalyseModal onClose={() => setShowAnalyse(false)} onSave={addLog} />}
      {showGoal && <GoalModal current={calorieGoal} onSave={updateCalorieGoal} onClose={() => setShowGoal(false)} />}
      {editingLog && (
        <EditLogModal log={editingLog} onSave={handleUpdate} onClose={() => setEditingLog(null)} />
      )}

      <div className="max-w-md mx-auto space-y-5">
        {/* header */}
        <div className="flex items-center justify-between animate-fade-in">
          <div className="flex items-center gap-1">
            <button onClick={() => shiftDay(-1)} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground">
              <CaretLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-2xl font-semibold">Diet</h1>
              <p className="text-sm text-muted-foreground">
                {isToday ? "Today" : new Date(`${selectedDate}T12:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
              </p>
            </div>
            <button onClick={() => shiftDay(1)} disabled={isToday} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground disabled:opacity-30">
              <CaretRight className="w-4 h-4" />
            </button>
          </div>
          <button onClick={() => setShowGoal(true)} className="p-2 rounded-xl hover:bg-muted transition-colors">
            <Sliders className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        {/* history strip */}
        <HistoryStrip selectedDate={selectedDate} onSelect={setSelectedDate} />

        {/* calorie ring summary */}
        <GlassCard className="animate-slide-up">
          <div className="flex items-center gap-5">
            {/* ring */}
            <div className="relative w-24 h-24 flex-shrink-0">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="40" fill="none" stroke="hsl(var(--muted))" strokeWidth="10" />
                <circle cx="50" cy="50" r="40" fill="none"
                  stroke={overBudget ? "hsl(var(--destructive))" : "hsl(var(--primary))"}
                  strokeWidth="10"
                  strokeDasharray={`${2 * Math.PI * 40}`}
                  strokeDashoffset={`${2 * Math.PI * 40 * (1 - progress / 100)}`}
                  strokeLinecap="round"
                  className="transition-all duration-700" />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className={cn("text-lg font-bold leading-none", overBudget ? "text-destructive" : "text-primary")}>
                  {totals.calories}
                </span>
                <span className="text-[10px] text-muted-foreground">eaten</span>
              </div>
            </div>

            {/* stats */}
            <div className="flex-1 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Goal</span>
                <span className="font-medium">{calorieGoal} kcal</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{overBudget ? "Over by" : "Remaining"}</span>
                <span className={cn("font-medium", overBudget ? "text-destructive" : "text-green-400")}>
                  {Math.abs(remaining)} kcal
                </span>
              </div>
              <div className="w-full bg-muted rounded-full h-1.5 mt-1">
                <div className={cn("h-1.5 rounded-full transition-all duration-700", overBudget ? "bg-destructive" : "bg-primary")}
                  style={{ width: `${progress}%` }} />
              </div>
            </div>
          </div>

          {/* macros row */}
          <div className="grid grid-cols-4 gap-2 mt-4">
            <MacroPill label="Protein" value={totals.protein} unit="g" color="bg-blue-500/10 text-blue-400" icon={Cow} />
            <MacroPill label="Carbs" value={totals.carbs} unit="g" color="bg-amber-500/10 text-amber-400" icon={Grains} />
            <MacroPill label="Fats" value={totals.fats} unit="g" color="bg-rose-500/10 text-rose-400" icon={Drop} />
            <MacroPill label="Fiber" value={totals.fiber} unit="g" color="bg-green-500/10 text-green-400" icon={Leaf} />
          </div>
        </GlassCard>

        {/* log meal button - only for today, so entries land on the day being viewed */}
        {isToday && (
          <GlowButton className="w-full animate-slide-up" onClick={() => setShowAnalyse(true)}>
            <Camera className="w-4 h-4 mr-2" /> Log a Meal
          </GlowButton>
        )}

        {/* meal sections */}
        {loading ? (
          <GlassCard className="h-32 flex items-center justify-center">
            <CircleNotch className="w-6 h-6 animate-spin text-muted-foreground" />
          </GlassCard>
        ) : (
          MEAL_TYPES.map((meal) => (
            <MealSection key={meal} meal={meal} logs={byMeal[meal] ?? []} onDelete={handleDelete} onEdit={setEditingLog} />
          ))
        )}
      </div>

      <BottomNav />
    </div>
  );
};

export default Diet;
