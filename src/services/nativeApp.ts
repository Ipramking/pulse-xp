import { LocalNotifications } from "@capacitor/local-notifications";
import { PushNotifications } from "@capacitor/push-notifications";
import { isNative } from "@/services/nativePush";

/** Prompts for the OS notification permission once on native launch, if not
 * already decided. On Android 13+ this is the single POST_NOTIFICATIONS
 * dialog shared by push and local notifications - requesting once via either
 * plugin satisfies both, but we check/request both APIs' own permission state
 * since each plugin tracks it independently. Safe to call every launch. */
export const requestNativeNotificationPermissions = async (): Promise<void> => {
  if (!isNative()) return;

  try {
    const local = await LocalNotifications.checkPermissions();
    if (local.display === "prompt" || local.display === "prompt-with-rationale") {
      await LocalNotifications.requestPermissions();
    }
  } catch {
    // non-critical - reminders just won't fire until the user grants it later
  }

  try {
    const push = await PushNotifications.checkPermissions();
    if (push.receive === "prompt" || push.receive === "prompt-with-rationale") {
      await PushNotifications.requestPermissions();
    }
  } catch {
    // non-critical
  }
};

const DAILY_REMINDER_ID = 900001;

/** Schedules the recurring 8am local "come workout" reminder. Idempotent -
 * safe to call on every app launch; it just re-registers the same ID. */
export const scheduleDailyWorkoutReminder = async (): Promise<void> => {
  if (!isNative()) return;
  try {
    const perms = await LocalNotifications.checkPermissions();
    if (perms.display !== "granted") return;

    await LocalNotifications.schedule({
      notifications: [
        {
          id: DAILY_REMINDER_ID,
          title: "Time to train 💪",
          body: "Your daily quest is waiting — come log a workout.",
          schedule: { on: { hour: 8, minute: 0 }, allowWhileIdle: true },
        },
      ],
    });
  } catch {
    // non-critical
  }
};

let timerNotificationId = 800001;

/** Schedules a one-off local notification `seconds` from now (rest timer /
 * countdown), so the user still gets pinged if the app is backgrounded.
 * Returns the notification id so the caller can cancel it if the timer is
 * stopped early (e.g. the user skips the rest). */
export const scheduleTimerNotification = async (
  title: string,
  body: string,
  seconds: number
): Promise<number | null> => {
  if (!isNative() || seconds <= 0) return null;
  try {
    const perms = await LocalNotifications.checkPermissions();
    if (perms.display !== "granted") return null;

    const id = timerNotificationId++;
    await LocalNotifications.schedule({
      notifications: [
        {
          id,
          title,
          body,
          schedule: { at: new Date(Date.now() + seconds * 1000) },
        },
      ],
    });
    return id;
  } catch {
    return null;
  }
};

export const cancelTimerNotification = async (id: number | null): Promise<void> => {
  if (!isNative() || id == null) return;
  try {
    await LocalNotifications.cancel({ notifications: [{ id }] });
  } catch {
    // non-critical
  }
};
