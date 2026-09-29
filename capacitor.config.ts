import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.pulseXP.app',
  appName: 'Pulse XP',
  webDir: 'dist',
  // Without this, fetch/XHR from the WebView's https://localhost origin to the
  // Supabase API (a different origin) can fail with a generic network error —
  // this routes requests through Android's native HTTP stack instead.
  plugins: {
    CapacitorHttp: { enabled: true },
  },
};

export default config;
