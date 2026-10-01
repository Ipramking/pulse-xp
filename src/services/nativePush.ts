import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { supabase } from "@/integrations/supabase/client";
import { APP_VERSION } from "@/lib/version";

export const isNative = () => Capacitor.isNativePlatform();

export const getNativePushPermission = async (): Promise<NotificationPermission> => {
  if (!isNative()) return "default";
  const status = await PushNotifications.checkPermissions();
  if (status.receive === "granted") return "granted";
  if (status.receive === "denied") return "denied";
  return "default";
};

/** Requests permission, registers with FCM, and saves the device token for this user.
 * Resolves once the token is saved (or false if permission was denied / registration failed). */
export const registerNativePush = (userId: string): Promise<boolean> => {
  if (!isNative()) return Promise.resolve(false);

  return new Promise((resolve) => {
    let settled = false;
    const finish = (result: boolean) => {
      if (settled) return;
      settled = true;
      registrationHandle.then((h) => h.remove());
      errorHandle.then((h) => h.remove());
      resolve(result);
    };

    const registrationHandle = PushNotifications.addListener("registration", async (token) => {
      const { error } = await supabase.from("push_subscriptions").upsert(
        {
          user_id: userId,
          platform: "android",
          endpoint: token.value,
          p256dh: null,
          auth: null,
          // Lets the server target release announcements at devices still behind
          app_version: APP_VERSION,
        },
        { onConflict: "user_id,endpoint" }
      );
      finish(!error);
    });

    const errorHandle = PushNotifications.addListener("registrationError", () => finish(false));

    (async () => {
      let status = await PushNotifications.checkPermissions();
      if (status.receive !== "granted") {
        status = await PushNotifications.requestPermissions();
      }
      if (status.receive !== "granted") {
        finish(false);
        return;
      }
      await PushNotifications.register();
    })();
  });
};

export const unregisterNativePush = async (userId: string): Promise<void> => {
  if (!isNative()) return;
  try {
    await PushNotifications.unregister();
  } catch { /* non-critical */ }
  await supabase.from("push_subscriptions").delete().eq("user_id", userId).eq("platform", "android");
};

/** Wires up foreground display + tap-to-open. Call once near app startup. */
export const attachNativePushListeners = () => {
  if (!isNative()) return;

  PushNotifications.addListener("pushNotificationActionPerformed", (action) => {
    const url = action.notification.data?.url;
    // Same-site paths only: "//host" and "/\host" start with "/" but are
    // treated by the browser as off-site URLs.
    if (typeof url === "string" && /^\/(?![/\\])/.test(url)) {
      window.location.href = url;
    }
  });
};
