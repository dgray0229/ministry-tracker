import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type AppTheme = 'dark' | 'light' | 'system';
export type MinistryRole = 'publisher' | 'aux-pioneer-15' | 'aux-pioneer-30' | 'regular-pioneer';

interface SettingsState {
  theme: AppTheme;
  role: MinistryRole;
  monthlyGoalHours: number;
  displayName: string;
  isSyncEnabled: boolean;
  
  // MVP Features
  trackUpToTheMinute: boolean;
  stopwatchStartTime: string | null;
  stopwatchAccumulatedTime: number;
  
  // Quick Win: Territory Not-at-Home Counter
  notAtHomeCount: number;
  
  setTheme: (theme: AppTheme) => void;
  setRole: (role: MinistryRole) => void;
  setMonthlyGoalHours: (hours: number) => void;
  setDisplayName: (name: string) => void;
  setSyncEnabled: (enabled: boolean) => void;
  
  // MVP Setters
  setTrackUpToTheMinute: (val: boolean) => Promise<void>;
  setStopwatchStartTime: (time: string | null) => Promise<void>;
  setStopwatchAccumulatedTime: (ms: number) => Promise<void>;
  
  // Quick Win Setter
  setNotAtHomeCount: (count: number) => Promise<void>;
  
  loadSettings: () => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  theme: 'dark',
  role: 'publisher',
  monthlyGoalHours: 10,
  displayName: '',
  isSyncEnabled: false,
  trackUpToTheMinute: false,
  stopwatchStartTime: null,
  stopwatchAccumulatedTime: 0,
  notAtHomeCount: 0,

  setTheme: async (theme) => {
    set({ theme });
    await AsyncStorage.setItem('@mytime_theme', theme);
  },
  setRole: async (role) => {
    let monthlyGoalHours = 10;
    if (role === 'aux-pioneer-15') monthlyGoalHours = 15;
    else if (role === 'aux-pioneer-30') monthlyGoalHours = 30;
    else if (role === 'regular-pioneer') monthlyGoalHours = 50;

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

  loadSettings: async () => {
    try {
      const savedTheme = await AsyncStorage.getItem('@mytime_theme') as AppTheme | null;
      const savedRole = await AsyncStorage.getItem('@mytime_role') as MinistryRole | null;
      const savedGoal = await AsyncStorage.getItem('@mytime_goal_hours');
      const savedName = await AsyncStorage.getItem('@mytime_display_name');
      const savedSync = await AsyncStorage.getItem('@mytime_sync_enabled');
      
      const savedMinuteTrack = await AsyncStorage.getItem('@mytime_minute_tracking');
      const savedStopwatchStart = await AsyncStorage.getItem('@mytime_stopwatch_start');
      const savedStopwatchAccumulated = await AsyncStorage.getItem('@mytime_stopwatch_accumulated');
      const savedNotAtHomes = await AsyncStorage.getItem('@mytime_not_at_homes');

      set({
        theme: savedTheme || 'dark',
        role: savedRole || 'publisher',
        monthlyGoalHours: savedGoal ? Number(savedGoal) : 10,
        displayName: savedName || '',
        isSyncEnabled: savedSync === 'true',
        trackUpToTheMinute: savedMinuteTrack === 'true',
        stopwatchStartTime: savedStopwatchStart || null,
        stopwatchAccumulatedTime: savedStopwatchAccumulated ? Number(savedStopwatchAccumulated) : 0,
        notAtHomeCount: savedNotAtHomes ? Number(savedNotAtHomes) : 0,
      });
    } catch (e) {
      console.error('Failed to load settings', e);
    }
  }
}));
