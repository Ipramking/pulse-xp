// VAPID Public Key for Web Push Notifications
// This key is used to identify the application server when subscribing to push notifications
// It's safe to expose this public key in client-side code
export const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY || "";

// Check if push notifications are properly configured
export const isPushConfigured = (): boolean => {
  return VAPID_PUBLIC_KEY.length > 0;
};