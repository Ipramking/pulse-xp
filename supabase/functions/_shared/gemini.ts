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

const MODEL = "gemini-2.5-flash";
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
  for (const key of keys) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts }] }),
      }
    );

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
    console.error("Gemini error (key ...%s):", key.slice(-4), res.status, errText.slice(0, 200));

    if (res.status === 429) sawRateLimit = true;
    // Rotate on quota, server-side, and bad/revoked-key failures. Google
    // reports an invalid/revoked key as HTTP 400 (API_KEY_INVALID), not
    // 401/403, so that case is detected from the body. Any other 400 is a
    // problem with our request, so another key won't help.
    const badKey = res.status === 400 && /API_KEY_INVALID|API key not valid|API key expired/i.test(errText);
    const rotatable = res.status === 429 || res.status >= 500 || res.status === 401 || res.status === 403 || badKey;
    if (!rotatable) {
      await refundBudget(supabaseAdmin);
      return { ok: false, status: 502, error: "AI_UPSTREAM_ERROR" };
    }
  }

  // Every key failed - nothing was served, so don't charge the daily budget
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
