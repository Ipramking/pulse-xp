// Single choke point for every Gemini call, so quota protection lives in one
// place instead of being copy-pasted per function.
//
//  1. KEY POOL  - GEMINI_API_KEYS (comma-separated) is tried in a random
//     order; on 429/5xx/auth failure the next key is tried. Falls back to the
//     single GEMINI_API_KEY, so nothing changes until more keys are added.
//  2. GLOBAL BUDGET - ai_budget_take() atomically counts calls per day across
//     ALL users (per-user limits alone can't protect a shared project quota).
//     Over the cap we return AI_BUSY and the client serves its offline
//     fallback workout / manual food entry instead of hard-failing.
//     Cap = AI_DAILY_CAP secret (default 3000). Fails OPEN if the counter is
//     unreachable - a counter outage must not take the feature down.

// Tried in this order. Google retires model names without warning (gemini-2.5-flash
// now answers 404 "no longer available to new users" for newer API keys), so we
// lead with the self-updating alias and keep older/lighter models as fallbacks.
const MODELS = ["gemini-flash-latest", "gemini-2.5-flash", "gemini-flash-lite-latest"];
const ATTEMPT_TIMEOUT_MS = 25_000;
const TOTAL_BUDGET_MS = 70_000;
const DEFAULT_DAILY_CAP = 3000;

export type GeminiResult =
  | { ok: true; text: string }
  | { ok: false; status: number; error: "AI_NOT_CONFIGURED" | "AI_BUSY" | "RATE_LIMIT" | "AI_UPSTREAM_ERROR" | "NO_JSON_IN_RESPONSE" };

function getKeys(): string[] {
  const pool = (Deno.env.get("GEMINI_API_KEYS") ?? "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
  const single = Deno.env.get("GEMINI_API_KEY")?.trim();
  if (single) pool.push(single);
  const unique = [...new Set(pool)];
  // Random start spreads load across keys instead of always hammering the first
  const start = unique.length > 0 ? Math.floor(Math.random() * unique.length) : 0;
  return [...unique.slice(start), ...unique.slice(0, start)];
}

// deno-lint-ignore no-explicit-any
async function underBudget(supabaseAdmin: any): Promise<boolean> {
  const cap = parseInt(Deno.env.get("AI_DAILY_CAP") ?? "", 10) || DEFAULT_DAILY_CAP;
  try {
    const { data, error } = await supabaseAdmin.rpc("ai_budget_take", { p_cap: cap });
    if (error) {
      console.error("ai_budget_take failed, failing open:", error.message);
      return true;
    }
    return data !== false;
  } catch (e) {
    console.error("ai_budget_take threw, failing open:", e);
    return true;
  }
}

// deno-lint-ignore no-explicit-any
export async function callGemini(supabaseAdmin: any, parts: unknown[]): Promise<GeminiResult> {
  const keys = getKeys();
  if (keys.length === 0) return { ok: false, status: 503, error: "AI_NOT_CONFIGURED" };

  if (!(await underBudget(supabaseAdmin))) {
    console.warn("Daily AI budget exhausted - serving fallback");
    return { ok: false, status: 503, error: "AI_BUSY" };
  }

  let sawRateLimit = false;
  const deadline = Date.now() + TOTAL_BUDGET_MS;

  // Best model first, across every key; only then fall back to the next model.
  for (const model of MODELS) {
    for (const key of keys) {
      if (Date.now() > deadline) break;

      let res: Response;
      try {
        res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contents: [{ parts }] }),
            signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
          },
        );
      } catch (e) {
        console.error("Gemini request failed (%s, key ...%s):", model, key.slice(-4), e instanceof Error ? e.message : e);
        continue; // timeout / network blip: try the next key or model
      }

      if (res.ok) {
        const data = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) {
          await refundBudget(supabaseAdmin);
          return { ok: false, status: 502, error: "NO_JSON_IN_RESPONSE" };
        }
        return { ok: true, text };
      }

      const errText = await res.text();
      console.error("Gemini error (%s, key ...%s):", model, key.slice(-4), res.status, errText.slice(0, 200));

      if (res.status === 429) sawRateLimit = true;
      // Worth trying another key/model: quota (429), server trouble or "high demand"
      // (5xx), a bad/revoked key (401/403, or 400 API_KEY_INVALID), and a retired or
      // unavailable model (404). Any other 400 means OUR request is wrong, so no
      // key or model will help.
      const badKey = res.status === 400 && /API_KEY_INVALID|API key not valid|API key expired/i.test(errText);
      const retryable =
        res.status === 429 || res.status === 404 || res.status >= 500 || res.status === 401 || res.status === 403 || badKey;
      if (!retryable) {
        await refundBudget(supabaseAdmin);
        return { ok: false, status: 502, error: "AI_UPSTREAM_ERROR" };
      }
    }
  }

  // Nothing worked - nothing was served, so don't charge the daily budget
  // (otherwise client retries during an outage would drain it for everyone).
  await refundBudget(supabaseAdmin);
  return sawRateLimit
    ? { ok: false, status: 429, error: "RATE_LIMIT" }
    : { ok: false, status: 502, error: "AI_UPSTREAM_ERROR" };
}

// deno-lint-ignore no-explicit-any
async function refundBudget(supabaseAdmin: any) {
  try {
    await supabaseAdmin.rpc("ai_budget_refund");
  } catch (e) {
    console.error("ai_budget_refund failed:", e);
  }
}
