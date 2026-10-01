# Releasing Pulse XP

The web app updates itself (service worker). An installed **APK never does**, so
releases reach phones through three channels that work together:

| Channel | Who it reaches | How |
|---|---|---|
| In-app banner | APKs on v1.9.0+ | Reads `/version.json` on launch / resume, offers **Update** |
| Push announcement | Android devices with notifications on | `npm run announce-update` (tap opens the update page) |
| "What's new" sheet | Everyone, once, after updating | Shown when the stored version differs from the running one |

Builds older than 1.9.0 contain no update check, so the push announcement is the
only thing that can reach them (and only if notifications were enabled).

## Release checklist

1. **Bump the version** in `src/lib/version.ts` (`APP_VERSION`, `RELEASE_DATE`) and
   write user-facing lines at the top of `WHATS_NEW` (the first 8 are shown).
   Bump `versionCode` / `versionName` in `android/app/build.gradle` to match.
   Only raise `MIN_SUPPORTED_VERSION` when an old build genuinely cannot work any
   more: it turns the update banner into a blocking "Update required" screen.
2. **Database first.** Apply any migrations and deploy edge functions the release
   depends on (`supabase db push`, `supabase functions deploy <name>`).
3. **Build the APK** (Android Studio JBR as `JAVA_HOME`):
   ```
   rm public/downloads/pulse-xp.apk          # never let the old APK get embedded
   npm run build && npx cap sync android     # `prebuild` regenerates public/version.json
   (cd android && ./gradlew assembleDebug)
   cp android/app/build/outputs/apk/debug/app-debug.apk public/downloads/pulse-xp.apk
   ```
   Verify: `apksigner verify`, `aapt2 dump badging` (versionCode/versionName), and
   that the APK does not contain `downloads/pulse-xp.apk`. Update `APK_SIZE` in
   `src/pages/ApkDownload.tsx`.
4. **Final web build** (`npm run build`, no `cap sync` after the APK is copied in),
   commit, push. Vercel deploys the site, the new APK and the new `version.json`.
5. **Confirm the deploy** serves the new files:
   `curl -s https://pulse-xp.vercel.app/version.json` shows the new version and the
   APK's `Content-Length` matches your file.
6. **Announce it to phones that are behind:**
   ```
   export CRON_SECRET=...            # Supabase Vault -> cron_secret
   npm run announce-update -- --dry-run     # who would be notified
   npm run announce-update                  # send
   ```
   Each device is notified once per release. Devices already on the new version, or
   already notified, are skipped.

## How targeting works

Android builds record `app_version` in `push_subscriptions` whenever they register
for push. The announcement goes to devices whose version is older than the release
**or unknown** (builds from before version tracking, which can't show a banner).
Unknown-version builds get an external link that opens the update page in the
system browser; known builds open the in-app `/apk` page.

## Notes

- `public/version.json` is generated, git-ignored, and rebuilt on every `npm run build`.
- Signing is currently the debug key. Moving to a release key means every user must
  uninstall and reinstall once (Android refuses a different signature), and the
  keystore must be backed up - losing it means nobody can ever update again.
