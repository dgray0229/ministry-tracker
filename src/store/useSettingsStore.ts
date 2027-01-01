import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { monthlyGoalForRole } from '../lib/ministry';

export type AppTheme = 'dark' | 'light' | 'system';
export type MinistryRole = 'publisher' | 'aux-pioneer-15' | 'aux-pioneer-30' | 'regular-pioneer';

interface SettingsState {
  theme: AppTheme;
  role: MinistryRole;
  monthlyGoalHours: number;
  displayName: string;
  isSyncEnabled: boolean;

  trackUpToTheMinute: boolean;
  stopwatchStartTime: string | null;
  stopwatchAccumulatedTime: number;

  notAtHomeCount: number;
  leftoverMinutes: number;
  submittedMonths: string[];
  appLockEnabled: boolean;
  monthEndReminderEnabled: boolean;

  setTheme: (theme: AppTheme) => void;
  setRole: (role: MinistryRole) => void;
  setMonthlyGoalHours: (hours: number) => void;
  setDisplayName: (name: string) => void;
  setSyncEnabled: (enabled: boolean) => void;

  setTrackUpToTheMinute: (val: boolean) => Promise<void>;
  setStopwatchStartTime: (time: string | null) => Promise<void>;
  setStopwatchAccumulatedTime: (ms: number) => Promise<void>;

  setNotAtHomeCount: (count: number) => Promise<void>;
  setLeftoverMinutes: (minutes: number) => Promise<void>;
  setMonthSubmitted: (monthKey: string, submitted: boolean) => Promise<void>;
  setAppLockEnabled: (enabled: boolean) => Promise<void>;
  setMonthEndReminderEnabled: (enabled: boolean) => Promise<void>;
  restoreSettings: (partial: Partial<Pick<SettingsState, 'leftoverMinutes' | 'submittedMonths' | 'role' | 'displayName' | 'notAtHomeCount'>>) => Promise<void>;

  loadSettings: () => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  theme: 'dark',
  role: 'publisher',
  monthlyGoalHours: 0,
  displayName: '',
  isSyncEnabled: false,
  trackUpToTheMinute: false,
  stopwatchStartTime: null,
  stopwatchAccumulatedTime: 0,
  notAtHomeCount: 0,
  leftoverMinutes: 0,
  submittedMonths: [],
  appLockEnabled: false,
  monthEndReminderEnabled: true,

  setTheme: async (theme) => {
    set({ theme });
    await AsyncStorage.setItem('@mytime_theme', theme);
  },
  setRole: async (role) => {
    const monthlyGoalHours = monthlyGoalForRole(role);
    set({ role, monthlyGoalHours });
    await AsyncStorage.setItem('@mytime_role', role);
    await AsyncStorage.setItem('@mytime_goal_hours', String(monthlyGoalHours));
  },
  setMonthlyGoalHours: async (hours) => {
    set({ monthlyGoalHours: hours });
    await AsyncStorage.setItem('@mytime_goal_hours', String(hours));
  },
  setDisplayName: async (name) => {
    set({ displayName: name });
    await AsyncStorage.setItem('@mytime_display_name', name);
  },
  setSyncEnabled: async (enabled) => {
    set({ isSyncEnabled: enabled });
    await AsyncStorage.setItem('@mytime_sync_enabled', String(enabled));
  },

  setTrackUpToTheMinute: async (val) => {
    set({ trackUpToTheMinute: val });
    await AsyncStorage.setItem('@mytime_minute_tracking', String(val));
  },

  setStopwatchStartTime: async (time) => {
    set({ stopwatchStartTime: time });
    if (time) {
      await AsyncStorage.setItem('@mytime_stopwatch_start', time);
    } else {
      await AsyncStorage.removeItem('@mytime_stopwatch_start');
    }
  },

  setStopwatchAccumulatedTime: async (ms) => {
    set({ stopwatchAccumulatedTime: ms });
    await AsyncStorage.setItem('@mytime_stopwatch_accumulated', String(ms));
  },

  setNotAtHomeCount: async (count) => {
    set({ notAtHomeCount: count });
    await AsyncStorage.setItem('@mytime_not_at_homes', String(count));
  },

  setLeftoverMinutes: async (minutes) => {
    const leftoverMinutes = Math.max(0, Math.round(minutes));
    set({ leftoverMinutes });
    await AsyncStorage.setItem('@mytime_leftover_minutes', String(leftoverMinutes));
  },

  setMonthSubmitted: async (monthKey, submitted) => {
    const current = get().submittedMonths;
    const submittedMonths = submitted
      ? Array.from(new Set([...current, monthKey]))
      : current.filter((key) => key !== monthKey);
    set({ submittedMonths });
    await AsyncStorage.setItem('@mytime_submitted_months', JSON.stringify(submittedMonths));
  },

  setAppLockEnabled: async (enabled) => {
    set({ appLockEnabled: enabled });
    await AsyncStorage.setItem('@mytime_app_lock', String(enabled));
  },

  setMonthEndReminderEnabled: async (enabled) => {
    set({ monthEndReminderEnabled: enabled });
    await AsyncStorage.setItem('@mytime_month_end_reminder', String(enabled));
  },

  restoreSettings: async (partial) => {
    const next: Partial<SettingsState> = {};
    if (typeof partial.leftoverMinutes === 'number') next.leftoverMinutes = partial.leftoverMinutes;
    if (partial.submittedMonths) next.submittedMonths = partial.submittedMonths;
    if (partial.role) {
      next.role = partial.role;
      next.monthlyGoalHours = monthlyGoalForRole(partial.role);
    }
    if (typeof partial.displayName === 'string') next.displayName = partial.displayName;
    if (typeof partial.notAtHomeCount === 'number') next.notAtHomeCount = partial.notAtHomeCount;
    set(next);
    if (typeof partial.leftoverMinutes === 'number') {
      await AsyncStorage.setItem('@mytime_leftover_minutes', String(partial.leftoverMinutes));
    }
    if (partial.submittedMonths) {
      await AsyncStorage.setItem('@mytime_submitted_months', JSON.stringify(partial.submittedMonths));
    }
    if (partial.role) {
      await AsyncStorage.setItem('@mytime_role', partial.role);
      await AsyncStorage.setItem('@mytime_goal_hours', String(monthlyGoalForRole(partial.role)));
    }
    if (typeof partial.displayName === 'string') {
      await AsyncStorage.setItem('@mytime_display_name', partial.displayName);
    }
    if (typeof partial.notAtHomeCount === 'number') {
      await AsyncStorage.setItem('@mytime_not_at_homes', String(partial.notAtHomeCount));
    }
  },

  loadSettings: async () => {
    try {
      const savedTheme = (await AsyncStorage.getItem('@mytime_theme')) as AppTheme | null;
      const savedRole = (await AsyncStorage.getItem('@mytime_role')) as MinistryRole | null;
      const savedGoal = await AsyncStorage.getItem('@mytime_goal_hours');
      const savedName = await AsyncStorage.getItem('@mytime_display_name');
      const savedSync = await AsyncStorage.getItem('@mytime_sync_enabled');

      const savedMinuteTrack = await AsyncStorage.getItem('@mytime_minute_tracking');
      const savedStopwatchStart = await AsyncStorage.getItem('@mytime_stopwatch_start');
      const savedStopwatchAccumulated = await AsyncStorage.getItem('@mytime_stopwatch_accumulated');
      const savedNotAtHomes = await AsyncStorage.getItem('@mytime_not_at_homes');
      const savedLeftover = await AsyncStorage.getItem('@mytime_leftover_minutes');
      const savedSubmitted = await AsyncStorage.getItem('@mytime_submitted_months');
      const savedAppLock = await AsyncStorage.getItem('@mytime_app_lock');
      const savedReminder = await AsyncStorage.getItem('@mytime_month_end_reminder');

      const role = savedRole || 'publisher';
      const monthlyGoalHours = savedGoal ? Number(savedGoal) : monthlyGoalForRole(role);

      set({
        theme: savedTheme || 'dark',
        role,
        monthlyGoalHours: role === 'publisher' ? 0 : monthlyGoalHours || monthlyGoalForRole(role),
        displayName: savedName || '',
        isSyncEnabled: savedSync === 'true',
        trackUpToTheMinute: savedMinuteTrack === 'true',
        stopwatchStartTime: savedStopwatchStart || null,
        stopwatchAccumulatedTime: savedStopwatchAccumulated ? Number(savedStopwatchAccumulated) : 0,
        notAtHomeCount: savedNotAtHomes ? Number(savedNotAtHomes) : 0,
        leftoverMinutes: savedLeftover ? Number(savedLeftover) : 0,
        submittedMonths: (() => {
          if (!savedSubmitted) return [];
          try {
            const parsed = JSON.parse(savedSubmitted);
            return Array.isArray(parsed) ? parsed : [];
          } catch {
            return [];
          }
        })(),
        appLockEnabled: savedAppLock === 'true',
        monthEndReminderEnabled: savedReminder !== 'false',
      });
    } catch (e) {
      console.error('Failed to load settings', e);
    }
  },
}));
