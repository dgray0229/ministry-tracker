import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';
import * as Notifications from 'expo-notifications';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { useDataStore } from '@/store/useDataStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { cancelMonthEndReminder, syncMonthEndReminder } from '@/lib/reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const loadSettings = useSettingsStore((state) => state.loadSettings);
  const loadLocalData = useDataStore((state) => state.loadLocalData);
  const submittedMonths = useSettingsStore((state) => state.submittedMonths);
  const monthEndReminderEnabled = useSettingsStore((state) => state.monthEndReminderEnabled);

  useEffect(() => {
    const init = async () => {
      await loadSettings();
      await loadLocalData();
    };
    init();
  }, [loadSettings, loadLocalData]);

  useEffect(() => {
    if (monthEndReminderEnabled) {
      syncMonthEndReminder(submittedMonths);
    } else {
      cancelMonthEndReminder();
    }
  }, [submittedMonths, monthEndReminderEnabled]);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <AppTabs />
    </ThemeProvider>
  );
}
