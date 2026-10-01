import { supabase } from "@/integrations/supabase/client";
import { isNative } from "@/services/nativePush";

export type ExportResult = "shared" | "downloaded";

/**
 * Fetches everything the app holds about the signed-in user (a single JSON
 * document built server-side) and hands it to them: the Android share sheet
 * in the app (save to Drive, email, notes...), a file download in the browser.
 */
export async function exportMyData(): Promise<ExportResult> {
  const { data, error } = await supabase.rpc("export_my_data");
  if (error) throw error;

  const json = JSON.stringify(data, null, 2);
  const filename = `pulse-xp-data-${new Date().toISOString().slice(0, 10)}.json`;

  if (isNative()) {
    const { Share } = await import("@capacitor/share");
    await Share.share({ title: filename, text: json, dialogTitle: "Save your Pulse XP data" });
    return "shared";
  }

  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "downloaded";
}
