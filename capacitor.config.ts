import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.pulseXP.app',
  appName: 'Pulse XP',
  webDir: 'dist',
  plugins: {
    // Status-bar icon for reminders / rest timers (white-on-transparent vector in res/drawable)
    LocalNotifications: { smallIcon: "ic_stat_pulse", iconColor: "#0891B2" },
  },
  // CapacitorHttp (routing fetch/XHR through Android's native stack) was removed:
  // Supabase answers CORS preflights for the WebView origin (https://localhost) on
  // REST, auth, storage and functions, so plain fetch works and avoids the bridge
  // overhead on every request. If network errors ever appear on a device, the
  // revert is: plugins: { CapacitorHttp: { enabled: true } }.
};

export default config;
