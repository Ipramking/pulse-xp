import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

const KEEP_ALIVE_KEY = "supabase_last_ping";
const PING_INTERVAL_MS = 3 * 24 * 60 * 60 * 1000; // 3 days

export const useSupabaseKeepAlive = () => {
  useEffect(() => {
    const ping = async () => {
      const last = localStorage.getItem(KEEP_ALIVE_KEY);
      const now = Date.now();

      if (last && now - parseInt(last, 10) < PING_INTERVAL_MS) return;

      const { error } = await supabase
        .from("challenges")
        .select("id")
        .limit(1);

      if (!error) {
        localStorage.setItem(KEEP_ALIVE_KEY, String(now));
      }
    };

    ping();
  }, []);
};
