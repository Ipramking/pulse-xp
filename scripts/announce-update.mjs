// Pushes "update available" to Android devices still on an older build.
//   npm run announce-update                 -> announces the version in version.ts
//   npm run announce-update -- 1.9.1        -> a specific version
//   npm run announce-update -- --dry-run    -> show who WOULD be notified, send nothing
//
// Needs CRON_SECRET in the environment (the same secret the reminder cron uses).
// It lives in Supabase Vault; never commit it.
//
// Note: exits via process.exitCode rather than process.exit(): on Windows,
// process.exit() right after a fetch trips a libuv assertion and clobbers the code.
import { readFileSync, existsSync } from "node:fs";

const env = { ...process.env };
if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !(m[1] in env)) env[m[1]] = m[2].trim().replace(/^"|"$/g, "");
  }
}

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const version =
  args.find((a) => /^\d+\.\d+\.\d+$/.test(a)) ??
  readFileSync("src/lib/version.ts", "utf8").match(/APP_VERSION\s*=\s*"([^"]+)"/)?.[1];
const base = env.VITE_SUPABASE_URL;

if (!env.CRON_SECRET) {
  console.error("CRON_SECRET is not set. Export it first (the value is in Supabase Vault).");
  process.exitCode = 1;
} else if (!base || !version) {
  console.error("Missing VITE_SUPABASE_URL (.env) or a version.");
  process.exitCode = 1;
} else {
  const res = await fetch(`${base}/functions/v1/announce-update`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "",
      Authorization: `Bearer ${env.CRON_SECRET}`,
    },
    body: JSON.stringify({ version, dryRun }),
  });
  console.log(`v${version}${dryRun ? " (dry run)" : ""} -> HTTP ${res.status}`);
  console.log(await res.text());
  process.exitCode = res.ok ? 0 : 1;
}
