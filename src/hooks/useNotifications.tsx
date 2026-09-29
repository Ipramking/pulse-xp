import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./useAuth";
import { VAPID_PUBLIC_KEY, isPushConfigured } from "@/lib/push-config";
import { isNative, getNativePushPermission, registerNativePush, unregisterNativePush } from "@/services/nativePush";

// Convert URL-safe base64 to Uint8Array
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export const useNotifications = () => {
  const { user } = useAuth();
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [isSupported, setIsSupported] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [swRegistration, setSwRegistration] = useState<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    const checkSupport = async () => {
      if (isNative()) {
        // Native: real background push goes through FCM, not the browser Push API
        setIsSupported(true);
        setPermission(await getNativePushPermission());
        setIsSubscribed(localStorage.getItem("pushNotificationsEnabled") === "true");
        return;
      }

      const notificationSupport = "Notification" in window;
      const swSupport = "serviceWorker" in navigator;
      const pushSupport = "PushManager" in window;

      setIsSupported(notificationSupport && swSupport && pushSupport);

      if (notificationSupport) {
        setPermission(Notification.permission);
      }

      if (swSupport) {
        try {
          const registration = await navigator.serviceWorker.register("/sw.js");
          setSwRegistration(registration);

          const subscription = await registration.pushManager.getSubscription();
          setIsSubscribed(!!subscription);
        } catch {
          // SW registration failed - notifications won't work but app continues
        }
      }
    };

    checkSupport();
  }, []);

  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (!isSupported) return false;
    if (isNative()) {
      const result = await getNativePushPermission();
      setPermission(result);
      return result === "granted";
    }

    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      return result === "granted";
    } catch {
      return false;
    }
  }, [isSupported]);

  const subscribeToPush = useCallback(async (): Promise<boolean> => {
    if (!isSupported || !user) return false;

    if (isNative()) {
      const registered = await registerNativePush(user.id);
      if (registered) {
        setIsSubscribed(true);
        setPermission("granted");
        localStorage.setItem("pushNotificationsEnabled", "true");
      }
      return registered;
    }

    try {
      // Request browser permission first
      const granted = await requestPermission();
      if (!granted) return false;

      // Try to get/create a push subscription if VAPID key exists
      if (swRegistration && isPushConfigured()) {
        let subscription = await swRegistration.pushManager.getSubscription();

        if (!subscription) {
          const applicationServerKey = urlBase64ToUint8Array(VAPID_PUBLIC_KEY);
          subscription = await swRegistration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: applicationServerKey as BufferSource,
          });
        }

        if (subscription) {
          const subscriptionJson = subscription.toJSON();
          await supabase.from("push_subscriptions").upsert({
            user_id: user.id,
            platform: "web",
            endpoint: subscriptionJson.endpoint!,
            p256dh: subscriptionJson.keys?.p256dh || "",
            auth: subscriptionJson.keys?.auth || "",
          }, { onConflict: "user_id,endpoint" });
        }
      }

      // Even without push subscription, local notifications work when permission is granted
      setIsSubscribed(true);
      localStorage.setItem("pushNotificationsEnabled", "true");
      return true;
    } catch {
      return false;
    }
  }, [isSupported, swRegistration, user, requestPermission]);

  const unsubscribeFromPush = useCallback(async (): Promise<boolean> => {
    if (!user) return false;

    if (isNative()) {
      await unregisterNativePush(user.id);
      setIsSubscribed(false);
      localStorage.removeItem("pushNotificationsEnabled");
      return true;
    }

    try {
      if (swRegistration) {
        const subscription = await swRegistration.pushManager.getSubscription();
        if (subscription) {
          await subscription.unsubscribe();
          await supabase
            .from("push_subscriptions")
            .delete()
            .eq("user_id", user.id)
            .eq("endpoint", subscription.endpoint);
        }
      }

      setIsSubscribed(false);
      localStorage.removeItem("pushNotificationsEnabled");
      return true;
    } catch {
      return false;
    }
  }, [swRegistration, user]);

  const sendNotification = useCallback(
    (title: string, options?: NotificationOptions) => {
      if (!isSupported || permission !== "granted") return null;

      try {
        const notification = new Notification(title, {
          icon: "/pwa-192.png",
          badge: "/pwa-192.png",
          ...options,
        });

        notification.onclick = () => {
          window.focus();
          notification.close();
        };

        return notification;
      } catch {
        return null;
      }
    },
    [isSupported, permission]
  );

  // Auto-subscribe if previously enabled. On native this re-registers on every
  // launch (FCM tokens can rotate), so it isn't gated on isSubscribed there.
  useEffect(() => {
    const checkAutoSubscribe = async () => {
      if (!user) return;
      if (!isNative() && (!swRegistration || isSubscribed)) return;

      const enabled = localStorage.getItem("pushNotificationsEnabled") === "true";
      if (enabled && permission === "granted") {
        await subscribeToPush();
      }
    };

    checkAutoSubscribe();
  }, [user, swRegistration, isSubscribed, permission, subscribeToPush]);

  return {
    isSupported,
    permission,
    isSubscribed,
    requestPermission,
    subscribeToPush,
    unsubscribeFromPush,
    sendNotification,
  };
};
