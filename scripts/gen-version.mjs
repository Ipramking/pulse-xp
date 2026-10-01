// Writes public/version.json from src/lib/version.ts + the Android versionCode,
// so the deployed site always advertises the release it contains. The native
// app fetches this file to know when it is out of date. Runs automatically
// before every `npm run build` (npm "prebuild" hook).
import { readFileSync, writeFileSync, existsSync, statSync } from "node:fs";

const src = readFileSync("src/lib/version.ts", "utf8");
const pick = (name) => {
  const m = src.match(new RegExp(`${name}\\s*=\\s*"([^"]+)"`));
  if (!m) throw new Error(`gen-version: ${name} not found in src/lib/version.ts`);
  return m[1];
};

const block = src.match(/WHATS_NEW\s*=\s*\[([\s\S]*?)\n\];/);
if (!block) throw new Error("gen-version: WHATS_NEW not found");
const notes = block[1]
  .split("\n")
  .map((l) => l.trim().replace(/,$/, ""))
  .filter((l) => l.startsWith('"') && l.endsWith('"'))
  .map((l) => JSON.parse(l))
  .slice(0, 8);

let versionCode = null;
const gradle = "android/app/build.gradle";
if (existsSync(gradle)) {
  const m = readFileSync(gradle, "utf8").match(/versionCode\s+(\d+)/);
  if (m) versionCode = Number(m[1]);
}

const apk = "public/downloads/pulse-xp.apk";
const info = {
  version: pick("APP_VERSION"),
  minSupported: pick("MIN_SUPPORTED_VERSION"),
  releaseDate: pick("RELEASE_DATE"),
  versionCode,
  apkBytes: existsSync(apk) ? statSync(apk).size : null,
  notes,
};

writeFileSync("public/version.json", JSON.stringify(info, null, 2) + "\n");
console.log(`gen-version: v${info.version} (min ${info.minSupported}, code ${versionCode}) -> public/version.json`);
