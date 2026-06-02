import * as Notifications from 'expo-notifications';

let focusTimerNotificationId: string | null = null;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function ensureNotificationPermissions(): Promise<boolean> {
  try {
    const { status: existing } = await Notifications.getPermissionsAsync();
    if (existing === 'granted') return true;
    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
}

/** Schedule local notification when focus timer ends (works in background). */
export async function scheduleFocusTimerEnd(seconds: number): Promise<void> {
  try {
    if (focusTimerNotificationId) {
      await Notifications.cancelScheduledNotificationAsync(focusTimerNotificationId);
      focusTimerNotificationId = null;
    }
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: '專注時間到',
        body: '本次專注已結束，回來看看成果吧。',
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(1, Math.round(seconds)),
      },
    });
    focusTimerNotificationId = id;
  } catch {
    // Permission denied or unsupported — ignore
  }
}

export async function cancelFocusTimerEnd(): Promise<void> {
  if (!focusTimerNotificationId) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(focusTimerNotificationId);
  } catch {
    // ignore
  }
  focusTimerNotificationId = null;
}

/** Immediate notification when a task is marked done (Expo Go: local only). */
export async function notifyTaskCompleted(taskTitle?: string): Promise<void> {
  try {
    const granted = await ensureNotificationPermissions();
    if (!granted) return;
    const trimmed = taskTitle?.trim();
    await Notifications.scheduleNotificationAsync({
      content: {
        title: '任務完成',
        body: trimmed ? `「${trimmed}」已完成` : '你的任務已標記為完成。',
        sound: true,
      },
      trigger: null,
    });
  } catch {
    // ignore
  }
}
