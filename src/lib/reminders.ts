import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { monthLabel, previousMonthKey } from './ministry';

export const MONTH_END_NOTIFICATION_ID = 'mytime-month-end-report';

export async function cancelMonthEndReminder(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(MONTH_END_NOTIFICATION_ID);
  } catch {
    // Ignore missing scheduled notifications.
  }
}

export async function syncMonthEndReminder(submittedMonths: string[]): Promise<void> {
  if (Platform.OS === 'web') return;

  const previous = previousMonthKey();
  if (submittedMonths.includes(previous)) {
    await cancelMonthEndReminder();
    return;
  }

  try {
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') return;

    await cancelMonthEndReminder();
    await Notifications.scheduleNotificationAsync({
      identifier: MONTH_END_NOTIFICATION_ID,
      content: {
        title: 'Turn in last month’s ministry report',
        body: `Please share your ${monthLabel(previous)} report with the congregation secretary.`,
        data: { type: 'month-end-report', month: previous },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.MONTHLY,
        day: 1,
        hour: 9,
        minute: 0,
      },
    });
  } catch (error) {
    console.warn('Unable to schedule month-end reminder', error);
  }
}
