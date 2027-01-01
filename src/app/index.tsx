import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Switch,
} from 'react-native';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  Clock,
  BookOpen,
  Users,
  LogOut,
  Plus,
  Minus,
  Play,
  Pause,
  Square,
  Sliders,
  CloudLightning,
  Sparkles,
  Zap,
  Bookmark,
  Check,
} from 'lucide-react-native';
import { auth, firebaseConfigError, firebaseReady } from '../config/firebase';
import { useSettingsStore, MinistryRole } from '../store/useSettingsStore';
import { useDataStore, ServiceLog } from '../store/useDataStore';
import { FluidBackground } from '../components/FluidBackground';
import { GlassCard } from '../components/GlassCard';
import { GlassButton } from '../components/GlassButton';
import { GlassInput } from '../components/GlassInput';
import { COLORS } from '../theme';
import { confirmAction, showAlert } from '../lib/alerts';
import { saveAppLockPasscode, clearAppLockPasscode } from '../lib/appLock';
import {
  ROLE_OPTIONS,
  cappedCreditHours,
  currentMonthKey,
  isPioneerRole,
  leftoverMinutesFromHours,
  monthLabel,
  pioneerCountedHours,
  preachingHours,
  previousMonthKey,
  remainingDaysInMonth,
  sharedInMinistryForMonth,
  studiesThisMonth,
  todayISO,
  visitsThisMonth,
} from '../lib/ministry';

const INSPIRATION_TEMPLATES = [
  { text: 'This good news of the Kingdom will be preached in all the inhabited earth...', ref: 'Matthew 24:14', topic: 'Kingdom Hope' },
  { text: 'Go therefore and make disciples of people of all the nations...', ref: 'Matthew 28:19, 20', topic: 'Discipleship' },
  { text: 'Let your words always be gracious, seasoned with salt...', ref: 'Colossians 4:6', topic: 'Gracious Conversations' },
  { text: 'Always ready to make a defense before everyone that demands of you a reason...', ref: '1 Peter 3:15', topic: 'Ready Defense' },
];

const PUBLICATION_TAGS = ['Watchtower', 'Awake!', 'Enjoy Life!', 'Hope Tract', 'Love People', 'Bible Studies'];

const CATEGORY_OPTIONS: { id: ServiceLog['category']; label: string }[] = [
  { id: 'public', label: 'Preaching' },
  { id: 'ldc', label: 'LDC credit' },
  { id: 'remote', label: 'Remote credit' },
  { id: 'credit', label: 'Other credit' },
];

export default function HomeScreen() {
  const {
    theme,
    role,
    monthlyGoalHours,
    displayName,
    setDisplayName,
    setRole,
    setSyncEnabled,
    loadSettings,
    trackUpToTheMinute,
    stopwatchStartTime,
    stopwatchAccumulatedTime,
    setTrackUpToTheMinute,
    setStopwatchStartTime,
    setStopwatchAccumulatedTime,
    leftoverMinutes,
    setLeftoverMinutes,
    submittedMonths,
    appLockEnabled,
    setAppLockEnabled,
    monthEndReminderEnabled,
    setMonthEndReminderEnabled,
  } = useSettingsStore();

  const {
    logs,
    returnVisits,
    monthReports,
    addServiceLog,
    updateServiceLog,
    deleteServiceLog,
    setMonthReport,
    loadLocalData,
    setupFirestoreSync,
    isLoading: isSyncingData,
  } = useDataStore();

  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [isOfflineOverride, setIsOfflineOverride] = useState(false);
  const [showSettingsPanel, setShowSettingsPanel] = useState(false);
  const [lockPasscode, setLockPasscode] = useState('');

  const [logDate, setLogDate] = useState(todayISO());
  const [logHours, setLogHours] = useState(1);
  const [logMinutes, setLogMinutes] = useState(0);
  const [logPlacementsText, setLogPlacementsText] = useState('');
  const [logVideos, setLogVideos] = useState(0);
  const [logNotes, setLogNotes] = useState('');
  const [logCategory, setLogCategory] = useState<ServiceLog['category']>('public');
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [isLogging, setIsLogging] = useState(false);

  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [timerDisplay, setTimerDisplay] = useState('00:00:00');
  const timerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [currentInspiration, setCurrentInspiration] = useState(INSPIRATION_TEMPLATES[0]);

  useEffect(() => {
    const initApp = async () => {
      await loadSettings();
      await loadLocalData();
      const randomIdx = Math.floor(Math.random() * INSPIRATION_TEMPLATES.length);
      setCurrentInspiration(INSPIRATION_TEMPLATES[randomIdx]);
    };
    initApp();
  }, [loadSettings, loadLocalData]);

  useEffect(() => {
    if (!auth) {
      setIsAuthenticated(false);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setIsAuthenticated(true);
        setSyncEnabled(true);
        const syncCleanup = setupFirestoreSync(user.uid);
        return () => syncCleanup();
      }
      setIsAuthenticated(false);
    });
    return () => unsubscribe();
  }, [setSyncEnabled, setupFirestoreSync]);

  useEffect(() => {
    if (stopwatchStartTime) {
      setIsTimerRunning(true);
      startStopwatchTick();
    } else {
      setIsTimerRunning(false);
      if (stopwatchAccumulatedTime > 0) {
        setTimerDisplay(formatMsToTimeString(stopwatchAccumulatedTime));
      } else {
        setTimerDisplay('00:00:00');
      }
    }
    return () => stopStopwatchTick();
  }, [stopwatchStartTime, stopwatchAccumulatedTime]);

  const startStopwatchTick = () => {
    stopStopwatchTick();
    timerIntervalRef.current = setInterval(() => {
      if (stopwatchStartTime) {
        const start = new Date(stopwatchStartTime).getTime();
        const now = Date.now();
        const elapsed = now - start + stopwatchAccumulatedTime;
        setTimerDisplay(formatMsToTimeString(elapsed));
      }
    }, 500);
  };

  const stopStopwatchTick = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
  };

  const formatMsToTimeString = (ms: number): string => {
    const totalSecs = Math.floor(ms / 1000);
    const secs = totalSecs % 60;
    const totalMins = Math.floor(totalSecs / 60);
    const mins = totalMins % 60;
    const hrs = Math.floor(totalMins / 60);
    return [hrs, mins, secs].map((value) => value.toString().padStart(2, '0')).join(':');
  };

  const handleAuth = async () => {
    if (!firebaseReady || !auth) {
      setAuthError('');
      return;
    }
    if (!email.trim() || !password) {
      setAuthError('Enter an email and password.');
      return;
    }
    setIsAuthLoading(true);
    setAuthError('');
    try {
      if (isLoginMode) {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (nameInput.trim()) await setDisplayName(nameInput.trim());
      }
    } catch (error: any) {
      setAuthError(error?.message || 'Unable to sign in. Check your details or continue offline.');
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      if (auth?.currentUser) await signOut(auth);
      setIsOfflineOverride(false);
      setIsAuthenticated(false);
    } catch (error: any) {
      showAlert('Sign out failed', error?.message || 'Unable to sign out.');
    }
  };

  const handleStartTimer = async () => {
    await setStopwatchStartTime(new Date().toISOString());
  };

  const handlePauseTimer = async () => {
    if (stopwatchStartTime) {
      const elapsed = Date.now() - new Date(stopwatchStartTime).getTime();
      await setStopwatchAccumulatedTime(stopwatchAccumulatedTime + elapsed);
      await setStopwatchStartTime(null);
    }
  };

  const handleResetTimer = async () => {
    stopStopwatchTick();
    await setStopwatchStartTime(null);
    await setStopwatchAccumulatedTime(0);
    setTimerDisplay('00:00:00');
  };

  const handleStopAndLogTimer = async () => {
    let finalElapsed = stopwatchAccumulatedTime;
    if (stopwatchStartTime) {
      finalElapsed += Date.now() - new Date(stopwatchStartTime).getTime();
    }
    const totalMins = Math.floor(finalElapsed / 1000 / 60);
    if (totalMins <= 0) {
      showAlert('Timer too short', 'Minimum 1 minute required.');
      return;
    }
    if (trackUpToTheMinute) {
      setLogHours(Math.floor(totalMins / 60));
      setLogMinutes(totalMins % 60);
    } else {
      const quarters = Math.round(totalMins / 15);
      setLogHours(Math.max(0.25, quarters * 0.25));
    }
    await handleResetTimer();
    showAlert('Stopwatch logged', `Time loaded in form: ${totalMins} minutes.`);
  };

  const resetLogger = () => {
    setLogDate(todayISO());
    setLogHours(1);
    setLogMinutes(0);
    setLogPlacementsText('');
    setLogVideos(0);
    setLogNotes('');
    setLogCategory('public');
    setEditingLogId(null);
  };

  const computedHours = () => {
    if (trackUpToTheMinute) return logHours + logMinutes / 60;
    return logHours;
  };

  const handleLogSubmit = async () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(logDate)) {
      showAlert('Invalid date', 'Use YYYY-MM-DD for the log date.');
      return;
    }
    setIsLogging(true);
    try {
      const payload = {
        date: logDate,
        hours: Number(computedHours().toFixed(2)),
        placements: logPlacementsText,
        videos: logVideos,
        returnVisitsCount: visitsThisMonth(returnVisits, logDate.slice(0, 7)),
        notes: logNotes,
        category: logCategory,
      };
      if (editingLogId) {
        await updateServiceLog(editingLogId, payload);
      } else {
        await addServiceLog(payload);
      }
      const monthKey = logDate.slice(0, 7);
      if (logCategory === 'public' && payload.hours > 0) {
        await setMonthReport(monthKey, { sharedInMinistry: true });
      }
      resetLogger();
    } catch (e) {
      console.error(e);
      showAlert('Save failed', 'Unable to save this service log.');
    } finally {
      setIsLogging(false);
    }
  };

  const handleEditLog = (log: ServiceLog) => {
    setEditingLogId(log.id);
    setLogDate(log.date);
    setLogCategory(log.category);
    setLogPlacementsText(log.placements);
    setLogVideos(log.videos);
    setLogNotes(log.notes);
    if (trackUpToTheMinute) {
      const totalMinutes = Math.round(log.hours * 60);
      setLogHours(Math.floor(totalMinutes / 60));
      setLogMinutes(totalMinutes % 60);
    } else {
      setLogHours(log.hours);
    }
  };

  const handleApplyPreset = async (presetHours: number, presetPlacements: string) => {
    setIsLogging(true);
    try {
      await addServiceLog({
        date: logDate || todayISO(),
        hours: presetHours,
        placements: presetPlacements,
        videos: 0,
        returnVisitsCount: visitsThisMonth(returnVisits, (logDate || todayISO()).slice(0, 7)),
        notes: 'Preaching service preset template log.',
        category: 'public',
      });
      await setMonthReport((logDate || todayISO()).slice(0, 7), { sharedInMinistry: true });
      showAlert('Preset saved', `${presetHours} hours logged.`);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLogging(false);
    }
  };

  const handleAddPlacementTag = (tag: string) => {
    if (logPlacementsText) {
      setLogPlacementsText((prev) => {
        const trimmed = prev.trim();
        if (trimmed.endsWith(',')) return `${trimmed} 1 ${tag}`;
        return `${trimmed}, 1 ${tag}`;
      });
    } else {
      setLogPlacementsText(`1 ${tag}`);
    }
  };

  const handleApplyLeftover = async () => {
    if (leftoverMinutes <= 0) {
      showAlert('No leftover minutes', 'There are no leftover minutes to add.');
      return;
    }
    if (trackUpToTheMinute) {
      const total = logHours * 60 + logMinutes + leftoverMinutes;
      setLogHours(Math.floor(total / 60));
      setLogMinutes(total % 60);
    } else {
      setLogHours(Number((logHours + leftoverMinutes / 60).toFixed(2)));
    }
    await setLeftoverMinutes(0);
  };

  const handleCloseMonth = async () => {
    const monthKey = currentMonthKey();
    const monthLogs = logs.filter((log) => log.date.startsWith(monthKey) && log.category === 'public');
    const hours = preachingHours(monthLogs);
    const leftover = leftoverMinutesFromHours(hours);
    await setLeftoverMinutes(leftover);
    showAlert('Month closed', `${leftover} leftover minutes will carry into the next log.`);
  };

  const handleManualSyncPush = async () => {
    const user = auth?.currentUser;
    if (!user) {
      showAlert('Sign in required', 'Please sign in to enable database sync.');
      return;
    }
    setupFirestoreSync(user.uid);
    showAlert('Sync started', 'Live cloud sync is synchronizing now.');
  };

  const handleToggleAppLock = async (enabled: boolean) => {
    if (enabled) {
      if (lockPasscode.trim().length < 4) {
        showAlert('Passcode needed', 'Enter a passcode of at least 4 digits, then turn the lock on.');
        return;
      }
      await saveAppLockPasscode(lockPasscode.trim());
      await setAppLockEnabled(true);
      setLockPasscode('');
    } else {
      await clearAppLockPasscode();
      await setAppLockEnabled(false);
    }
  };

  const monthKey = currentMonthKey();
  const currentMonthLogs = logs.filter((log) => log.date.startsWith(monthKey));
  const monthPreaching = preachingHours(currentMonthLogs);
  const monthCredit = cappedCreditHours(currentMonthLogs);
  const monthCounted = pioneerCountedHours(currentMonthLogs);
  const studies = studiesThisMonth(returnVisits, monthKey);
  const visits = visitsThisMonth(returnVisits, monthKey);
  const shared = sharedInMinistryForMonth(
    currentMonthLogs,
    monthKey,
    monthReports[monthKey]?.sharedInMinistry
  );
  const hourProgress = monthlyGoalHours > 0 ? (monthCounted / monthlyGoalHours) * 100 : 0;
  const remainingHours = Math.max(0, monthlyGoalHours - monthCounted);
  const pace = remainingHours / remainingDaysInMonth();
  const pioneer = isPioneerRole(role);
  const previousMonth = previousMonthKey();
  const showMonthBanner =
    new Date().getDate() <= 7 && !submittedMonths.includes(previousMonth);

  const isDark = theme === 'dark';
  const currentColors = isDark ? COLORS.dark : COLORS.light;

  if (isAuthenticated === null) {
    return (
      <View style={[styles.loadingCenter, { backgroundColor: COLORS.dark.canvas }]}>
        <ActivityIndicator size="large" color={COLORS.dark.accentPurple} />
      </View>
    );
  }

  if (!isAuthenticated && !isOfflineOverride) {
    return (
      <FluidBackground>
        <ScrollView contentContainerStyle={styles.authScroll}>
          <View style={styles.authContainer}>
            <View style={styles.brandHeader}>
              <View style={[styles.logoIcon, { backgroundColor: currentColors.accentPurple }]}>
                <Clock size={36} color="#FFF" />
              </View>
              <Text style={[styles.brandTitle, { color: currentColors.textPrimary }]}>MyTime</Text>
              <Text style={[styles.brandSubtitle, { color: currentColors.textSecondary }]}>
                Next-Gen Glassmorphic Ministry Sync
              </Text>
            </View>

            <GlassCard style={styles.authCard}>
              <Text style={[styles.authCardTitle, { color: currentColors.textPrimary }]}>
                {isLoginMode ? 'Welcome Back' : 'Create Account'}
              </Text>
              {firebaseConfigError ? <Text style={styles.errorText}>{firebaseConfigError}</Text> : null}
              {authError ? <Text style={styles.errorText}>{authError}</Text> : null}
              {!isLoginMode && (
                <GlassInput
                  placeholder="Your Name"
                  value={nameInput}
                  onChangeText={setNameInput}
                  style={styles.authField}
                  autoCapitalize="words"
                />
              )}
              <GlassInput
                placeholder="Email Address"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                style={styles.authField}
              />
              <GlassInput
                placeholder="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                style={styles.authField}
              />
              {isAuthLoading ? (
                <ActivityIndicator size="small" color={currentColors.accentPurple} style={styles.authLoader} />
              ) : (
                <GlassButton
                  title={isLoginMode ? 'Sign In' : 'Sign Up'}
                  onPress={handleAuth}
                  variant="accent"
                  style={styles.authSubmitBtn}
                />
              )}
              <TouchableOpacity onPress={() => setIsLoginMode(!isLoginMode)} style={styles.toggleAuthMode}>
                <Text style={{ color: currentColors.accentCyan, textAlign: 'center' }}>
                  {isLoginMode ? "Don't have an account? Sign Up" : 'Already have an account? Sign In'}
                </Text>
              </TouchableOpacity>
            </GlassCard>

            <TouchableOpacity onPress={() => setIsOfflineOverride(true)} style={styles.offlineBtn}>
              <Text style={{ color: currentColors.textSecondary, textDecorationLine: 'underline' }}>
                Skip Login & Use Offline
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </FluidBackground>
    );
  }

  return (
    <FluidBackground>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.greetingText, { color: currentColors.textPrimary }]}>
              Hello, {displayName || auth?.currentUser?.email?.split('@')[0] || 'Publisher'}
            </Text>
            <Text style={[styles.roleBadge, { color: currentColors.accentCyan }]}>
              {role.toUpperCase().replace(/-/g, ' ')}
            </Text>
          </View>
          <View style={styles.headerActions}>
            {auth?.currentUser ? (
              <TouchableOpacity onPress={handleManualSyncPush} style={styles.syncStatusBadge}>
                <View style={[styles.statusIndicatorDot, { backgroundColor: isSyncingData ? '#F59E0B' : '#10B981' }]} />
                <CloudLightning size={16} color={currentColors.textSecondary} />
              </TouchableOpacity>
            ) : (
              <View style={styles.syncStatusBadge}>
                <View style={[styles.statusIndicatorDot, { backgroundColor: '#94A3B8' }]} />
                <Text style={{ fontSize: 10, color: currentColors.textSecondary }}>Offline</Text>
              </View>
            )}
            <TouchableOpacity onPress={() => setShowSettingsPanel(!showSettingsPanel)} style={styles.settingsIconBtn}>
              <Sliders size={20} color={currentColors.textSecondary} />
            </TouchableOpacity>
            <TouchableOpacity onPress={handleSignOut} style={styles.signOutBtn}>
              <LogOut size={20} color={currentColors.textSecondary} />
            </TouchableOpacity>
          </View>
        </View>

        {showMonthBanner ? (
          <GlassCard style={styles.bannerCard}>
            <Text style={[styles.bannerTitle, { color: currentColors.textPrimary }]}>
              {monthLabel(previousMonth)} report is due
            </Text>
            <Text style={{ color: currentColors.textSecondary, fontSize: 12 }}>
              Share last month’s report, then mark it submitted on the Reports tab to stop the reminder.
            </Text>
          </GlassCard>
        ) : null}

        <GlassCard style={styles.inspirationCard}>
          <View style={styles.inspirationHeader}>
            <Sparkles size={18} color={currentColors.accentCyan} />
            <Text style={[styles.inspirationHeadingText, { color: currentColors.textPrimary }]}>
              Ministry Inspiration: {currentInspiration.topic}
            </Text>
          </View>
          <Text style={[styles.inspirationText, { color: currentColors.textPrimary }]}>
            "{currentInspiration.text}"
          </Text>
          <Text style={[styles.inspirationRef, { color: currentColors.accentPurple }]}>— {currentInspiration.ref}</Text>
        </GlassCard>

        {showSettingsPanel && (
          <GlassCard style={styles.settingsPanel}>
            <Text style={[styles.settingsPanelTitle, { color: currentColors.textPrimary }]}>Settings</Text>
            <Text style={[styles.settingLabel, { color: currentColors.textPrimary, marginBottom: 8 }]}>Ministry role</Text>
            <View style={styles.chipRow}>
              {ROLE_OPTIONS.map((option) => (
                <TouchableOpacity
                  key={option.id}
                  onPress={() => setRole(option.id as MinistryRole)}
                  style={[
                    styles.chip,
                    {
                      borderColor: currentColors.glassBorder,
                      backgroundColor: role === option.id ? currentColors.accentPurple : 'transparent',
                    },
                  ]}
                >
                  <Text style={{ color: role === option.id ? '#FFF' : currentColors.textPrimary, fontSize: 12 }}>
                    {option.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.settingSwitchRow}>
              <View style={styles.settingSwitchText}>
                <Text style={[styles.settingLabel, { color: currentColors.textPrimary }]}>Track Up to the Minute</Text>
                <Text style={[styles.settingDesc, { color: currentColors.textSecondary }]}>
                  Log precision minutes rather than standard 15-minute increments.
                </Text>
              </View>
              <Switch
                value={trackUpToTheMinute}
                onValueChange={setTrackUpToTheMinute}
                trackColor={{ false: '#767577', true: currentColors.accentCyan }}
                thumbColor="#f4f3f4"
              />
            </View>

            <View style={styles.settingSwitchRow}>
              <View style={styles.settingSwitchText}>
                <Text style={[styles.settingLabel, { color: currentColors.textPrimary }]}>Month-end reminder</Text>
                <Text style={[styles.settingDesc, { color: currentColors.textSecondary }]}>
                  Remind me on the 1st until last month’s report is marked submitted.
                </Text>
              </View>
              <Switch
                value={monthEndReminderEnabled}
                onValueChange={setMonthEndReminderEnabled}
                trackColor={{ false: '#767577', true: currentColors.accentCyan }}
                thumbColor="#f4f3f4"
              />
            </View>

            <View style={styles.settingSwitchRow}>
              <View style={styles.settingSwitchText}>
                <Text style={[styles.settingLabel, { color: currentColors.textPrimary }]}>Lock return-visit notes</Text>
                <Text style={[styles.settingDesc, { color: currentColors.textSecondary }]}>
                  Require a passcode or biometrics before opening contact notes.
                </Text>
              </View>
              <Switch
                value={appLockEnabled}
                onValueChange={handleToggleAppLock}
                trackColor={{ false: '#767577', true: currentColors.accentCyan }}
                thumbColor="#f4f3f4"
              />
            </View>
            {!appLockEnabled ? (
              <GlassInput
                placeholder="New lock passcode"
                value={lockPasscode}
                onChangeText={setLockPasscode}
                secureTextEntry
                keyboardType="number-pad"
                style={{ marginTop: 8 }}
              />
            ) : null}
          </GlassCard>
        )}

        <GlassCard style={styles.timerCard}>
          <Text style={[styles.timerHeading, { color: currentColors.textPrimary }]}>Active Field Timer</Text>
          <Text style={[styles.timerDigits, { color: currentColors.textPrimary }]}>{timerDisplay}</Text>
          <View style={styles.timerActions}>
            {!isTimerRunning ? (
              <TouchableOpacity onPress={handleStartTimer} style={[styles.timerControlBtn, { backgroundColor: currentColors.accentCyan }]}>
                <Play size={20} color="#FFF" />
                <Text style={styles.timerBtnText}>Start Timer</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={handlePauseTimer} style={[styles.timerControlBtn, { backgroundColor: '#F59E0B' }]}>
                <Pause size={20} color="#FFF" />
                <Text style={styles.timerBtnText}>Pause</Text>
              </TouchableOpacity>
            )}
            {(stopwatchStartTime || stopwatchAccumulatedTime > 0) && (
              <>
                <TouchableOpacity onPress={handleStopAndLogTimer} style={[styles.timerControlBtn, { backgroundColor: currentColors.accentPurple }]}>
                  <Square size={16} color="#FFF" />
                  <Text style={styles.timerBtnText}>Stop & Log</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleResetTimer} style={[styles.timerResetBtn, { borderColor: currentColors.glassBorder }]}>
                  <Text style={{ color: currentColors.textSecondary, fontSize: 13 }}>Reset</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </GlassCard>

        <GlassCard style={styles.statsCard}>
          <Text style={[styles.sectionTitle, { color: currentColors.textPrimary }]}>This Month's Progress</Text>
          {pioneer ? (
            <>
              <View style={styles.gaugeRow}>
                <View style={styles.progressCircleContainer}>
                  <Text style={[styles.progressNumber, { color: currentColors.textPrimary }]}>
                    {monthCounted.toFixed(trackUpToTheMinute ? 2 : 1)}
                    <Text style={[styles.progressMax, { color: currentColors.textSecondary }]}>/{monthlyGoalHours}h</Text>
                  </Text>
                  <Text style={[styles.progressLabel, { color: currentColors.textSecondary }]}>Hours + credit</Text>
                </View>
                <View style={styles.progressBarContainer}>
                  <View style={[styles.progressBarBg, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)' }]}>
                    <View
                      style={[
                        styles.progressBarFill,
                        { width: `${Math.min(hourProgress, 100)}%`, backgroundColor: currentColors.accentPurple },
                      ]}
                    />
                  </View>
                  <Text style={[styles.progressPercentText, { color: currentColors.accentCyan }]}>
                    {Math.round(hourProgress)}% reached · {pace.toFixed(2)}h/day still needed
                  </Text>
                </View>
              </View>
              <View style={styles.metricsRow}>
                <View style={styles.metricItem}>
                  <Clock size={20} color={currentColors.accentCyan} />
                  <Text style={[styles.metricVal, { color: currentColors.textPrimary }]}>{monthPreaching.toFixed(1)}</Text>
                  <Text style={[styles.metricLabel, { color: currentColors.textSecondary }]}>Hours</Text>
                </View>
                <View style={styles.metricItem}>
                  <BookOpen size={20} color={currentColors.accentCyan} />
                  <Text style={[styles.metricVal, { color: currentColors.textPrimary }]}>{monthCredit.toFixed(1)}</Text>
                  <Text style={[styles.metricLabel, { color: currentColors.textSecondary }]}>Credit</Text>
                </View>
                <View style={styles.metricItem}>
                  <Users size={20} color={currentColors.accentCyan} />
                  <Text style={[styles.metricVal, { color: currentColors.textPrimary }]}>{studies}</Text>
                  <Text style={[styles.metricLabel, { color: currentColors.textSecondary }]}>Studies</Text>
                </View>
              </View>
              <Text style={{ color: currentColors.textSecondary, fontSize: 12, marginTop: 12 }}>
                Leftover minutes: {leftoverMinutes} · Credit cap 55h
              </Text>
              <View style={{ marginTop: 12, gap: 8 }}>
                <GlassButton title="Add leftover minutes to this log" onPress={handleApplyLeftover} variant="secondary" />
                <GlassButton title="Close month and carry leftover minutes" onPress={handleCloseMonth} variant="secondary" />
              </View>
            </>
          ) : (
            <>
              <View style={styles.publisherToggle}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.settingLabel, { color: currentColors.textPrimary }]}>Shared in ministry</Text>
                  <Text style={[styles.settingDesc, { color: currentColors.textSecondary }]}>
                    Publishers report whether they shared in the ministry this month.
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setMonthReport(monthKey, { sharedInMinistry: !shared })}
                  style={[
                    styles.checkBox,
                    {
                      borderColor: currentColors.glassBorder,
                      backgroundColor: shared ? currentColors.accentCyan : 'transparent',
                    },
                  ]}
                >
                  {shared ? <Check size={14} color="#FFF" /> : null}
                </TouchableOpacity>
              </View>
              <View style={styles.metricsRow}>
                <View style={styles.metricItem}>
                  <BookOpen size={20} color={currentColors.accentCyan} />
                  <Text style={[styles.metricVal, { color: currentColors.textPrimary }]}>{studies}</Text>
                  <Text style={[styles.metricLabel, { color: currentColors.textSecondary }]}>Studies</Text>
                </View>
                <View style={styles.metricItem}>
                  <Users size={20} color={currentColors.accentCyan} />
                  <Text style={[styles.metricVal, { color: currentColors.textPrimary }]}>{visits}</Text>
                  <Text style={[styles.metricLabel, { color: currentColors.textSecondary }]}>Visits</Text>
                </View>
                <View style={styles.metricItem}>
                  <Clock size={20} color={currentColors.accentCyan} />
                  <Text style={[styles.metricVal, { color: currentColors.textPrimary }]}>{monthPreaching.toFixed(1)}</Text>
                  <Text style={[styles.metricLabel, { color: currentColors.textSecondary }]}>Hours noted</Text>
                </View>
              </View>
            </>
          )}
        </GlassCard>

        <GlassCard style={styles.loggerCard}>
          <Text style={[styles.loggerTitle, { color: currentColors.textPrimary }]}>
            {editingLogId ? 'Edit Service Log' : 'Log Service'}
          </Text>
          <GlassInput
            placeholder="Date (YYYY-MM-DD)"
            value={logDate}
            onChangeText={setLogDate}
            style={{ marginBottom: 12 }}
          />
          <View style={styles.chipRow}>
            {CATEGORY_OPTIONS.map((option) => (
              <TouchableOpacity
                key={option.id}
                onPress={() => setLogCategory(option.id)}
                style={[
                  styles.chip,
                  {
                    borderColor: currentColors.glassBorder,
                    backgroundColor: logCategory === option.id ? currentColors.accentPurple : 'transparent',
                  },
                ]}
              >
                <Text style={{ color: logCategory === option.id ? '#FFF' : currentColors.textPrimary, fontSize: 12 }}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {!trackUpToTheMinute ? (
            <View style={styles.stepperContainer}>
              <Text style={[styles.counterLabel, { color: currentColors.textSecondary }]}>Time (15-min intervals)</Text>
              <View style={styles.counterControls}>
                <TouchableOpacity onPress={() => setLogHours(Math.max(0.25, logHours - 0.25))} style={[styles.counterBtn, { borderColor: currentColors.glassBorder }]}>
                  <Minus size={18} color={currentColors.textPrimary} />
                </TouchableOpacity>
                <Text style={[styles.counterValue, { color: currentColors.textPrimary }]}>
                  {logHours.toFixed(2)}h ({Math.round(logHours * 60)}m)
                </Text>
                <TouchableOpacity onPress={() => setLogHours(logHours + 0.25)} style={[styles.counterBtn, { borderColor: currentColors.glassBorder }]}>
                  <Plus size={18} color={currentColors.textPrimary} />
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.counterRow}>
              <View style={styles.counterBlock}>
                <Text style={[styles.counterLabel, { color: currentColors.textSecondary }]}>Hours</Text>
                <View style={styles.counterControls}>
                  <TouchableOpacity onPress={() => setLogHours(Math.max(0, logHours - 1))} style={[styles.counterBtn, { borderColor: currentColors.glassBorder }]}>
                    <Minus size={18} color={currentColors.textPrimary} />
                  </TouchableOpacity>
                  <Text style={[styles.counterValue, { color: currentColors.textPrimary }]}>{logHours}</Text>
                  <TouchableOpacity onPress={() => setLogHours(logHours + 1)} style={[styles.counterBtn, { borderColor: currentColors.glassBorder }]}>
                    <Plus size={18} color={currentColors.textPrimary} />
                  </TouchableOpacity>
                </View>
              </View>
              <View style={styles.counterBlock}>
                <Text style={[styles.counterLabel, { color: currentColors.textSecondary }]}>Minutes</Text>
                <View style={styles.counterControls}>
                  <TouchableOpacity onPress={() => setLogMinutes(Math.max(0, logMinutes - 1))} style={[styles.counterBtn, { borderColor: currentColors.glassBorder }]}>
                    <Minus size={18} color={currentColors.textPrimary} />
                  </TouchableOpacity>
                  <Text style={[styles.counterValue, { color: currentColors.textPrimary }]}>{logMinutes}</Text>
                  <TouchableOpacity onPress={() => setLogMinutes(Math.min(59, logMinutes + 1))} style={[styles.counterBtn, { borderColor: currentColors.glassBorder }]}>
                    <Plus size={18} color={currentColors.textPrimary} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}

          <View style={styles.formGroup}>
            <Text style={[styles.counterLabel, { color: currentColors.textSecondary, marginBottom: 8 }]}>
              Publications / Placements (personal notes)
            </Text>
            <GlassInput
              placeholder="e.g. 2 Watchtowers, 1 Hope tract"
              value={logPlacementsText}
              onChangeText={setLogPlacementsText}
              style={styles.notesInput}
            />
            <View style={styles.autocompleteContainer}>
              <Text style={[styles.tinyHintLabel, { color: currentColors.textSecondary }]}>Tap standard tags to add:</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tagScroll}>
                {PUBLICATION_TAGS.map((tag) => (
                  <TouchableOpacity
                    key={tag}
                    onPress={() => handleAddPlacementTag(tag)}
                    style={[styles.tagPill, { borderColor: currentColors.glassBorder, backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)' }]}
                  >
                    <Bookmark size={11} color={currentColors.accentCyan} style={{ marginRight: 3 }} />
                    <Text style={[styles.tagPillText, { color: currentColors.textPrimary }]}>{tag}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>

          <View style={styles.stepperContainer}>
            <Text style={[styles.counterLabel, { color: currentColors.textSecondary }]}>Video Showings</Text>
            <View style={styles.counterControls}>
              <TouchableOpacity onPress={() => setLogVideos(Math.max(0, logVideos - 1))} style={[styles.counterBtn, { borderColor: currentColors.glassBorder }]}>
                <Minus size={18} color={currentColors.textPrimary} />
              </TouchableOpacity>
              <Text style={[styles.counterValue, { color: currentColors.textPrimary }]}>{logVideos}</Text>
              <TouchableOpacity onPress={() => setLogVideos(logVideos + 1)} style={[styles.counterBtn, { borderColor: currentColors.glassBorder }]}>
                <Plus size={18} color={currentColors.textPrimary} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.formGroup}>
            <Text style={[styles.counterLabel, { color: currentColors.textSecondary, marginBottom: 8 }]}>Service Log Notes</Text>
            <GlassInput
              placeholder="Activity notes (territory, resident discussion details)"
              value={logNotes}
              onChangeText={setLogNotes}
              style={styles.notesInput}
            />
          </View>

          <GlassButton
            title={editingLogId ? 'Save changes' : 'Log Active Service'}
            onPress={handleLogSubmit}
            variant="accent"
            disabled={isLogging}
            style={styles.submitLogBtn}
          />
          {editingLogId ? (
            <GlassButton title="Cancel edit" onPress={resetLogger} variant="secondary" style={{ marginTop: 8 }} />
          ) : null}

          <View style={styles.presetBlock}>
            <Text style={[styles.presetBlockTitle, { color: currentColors.textSecondary }]}>One-Tap Log Templates</Text>
            <View style={styles.presetsRow}>
              <TouchableOpacity onPress={() => handleApplyPreset(1, '1 Watchtower')} style={[styles.presetBtn, { borderColor: currentColors.glassBorder }]}>
                <Zap size={13} color={currentColors.accentCyan} style={{ marginRight: 4 }} />
                <Text style={[styles.presetBtnText, { color: currentColors.textPrimary }]}>1h + placement</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleApplyPreset(2, '')} style={[styles.presetBtn, { borderColor: currentColors.glassBorder }]}>
                <Zap size={13} color={currentColors.accentCyan} style={{ marginRight: 4 }} />
                <Text style={[styles.presetBtnText, { color: currentColors.textPrimary }]}>2h (no pl.)</Text>
              </TouchableOpacity>
            </View>
          </View>
        </GlassCard>

        <View style={styles.historyContainer}>
          <Text style={[styles.historyHeading, { color: currentColors.textPrimary }]}>Service History</Text>
          {currentMonthLogs.length === 0 ? (
            <Text style={[styles.emptyHistory, { color: currentColors.textSecondary }]}>
              No service logs recorded for this month.
            </Text>
          ) : (
            currentMonthLogs
              .slice()
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((log) => (
                <GlassCard key={log.id} style={styles.historyItemCard}>
                  <View style={styles.historyHeader}>
                    <Text style={[styles.historyDate, { color: currentColors.textPrimary }]}>
                      {log.date} · {log.category}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 12 }}>
                      <TouchableOpacity onPress={() => handleEditLog(log)}>
                        <Text style={{ color: currentColors.accentCyan, fontSize: 13 }}>Edit</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() =>
                          confirmAction('Delete log', 'Remove this service log?', () => {
                            deleteServiceLog(log.id);
                          }, 'Delete')
                        }
                      >
                        <Text style={{ color: '#EF4444', fontSize: 13 }}>Delete</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                  <View style={styles.historyContent}>
                    <Text style={[styles.historyStatSnippet, { color: currentColors.textSecondary }]}>
                      {log.hours.toFixed(2)}h · {log.videos} showings
                    </Text>
                    {log.placements ? (
                      <Text style={[styles.historyPlacedSnippet, { color: currentColors.accentCyan }]}>Placed: {log.placements}</Text>
                    ) : null}
                    {log.notes ? (
                      <Text style={[styles.historyNote, { color: currentColors.textSecondary }]}>"{log.notes}"</Text>
                    ) : null}
                  </View>
                </GlassCard>
              ))
          )}
        </View>
      </ScrollView>
    </FluidBackground>
  );
}

const styles = StyleSheet.create({
  loadingCenter: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  authScroll: { flexGrow: 1, justifyContent: 'center' },
  authContainer: { paddingHorizontal: 24, paddingVertical: 40, alignItems: 'stretch' },
  brandHeader: { alignItems: 'center', marginBottom: 32 },
  logoIcon: {
    width: 72, height: 72, borderRadius: 24, alignItems: 'center', justifyContent: 'center',
    shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.3, shadowRadius: 16, elevation: 6, marginBottom: 16,
  },
  brandTitle: { fontSize: 32, fontWeight: '800', letterSpacing: 0.5 },
  brandSubtitle: { fontSize: 14, marginTop: 4, textAlign: 'center' },
  authCard: { padding: 24 },
  authCardTitle: { fontSize: 20, fontWeight: '700', marginBottom: 20, textAlign: 'center' },
  authField: { marginBottom: 16 },
  authSubmitBtn: { marginTop: 8 },
  authLoader: { marginVertical: 14 },
  toggleAuthMode: { marginTop: 18, padding: 8 },
  offlineBtn: { marginTop: 24, alignSelf: 'center', padding: 12 },
  errorText: { color: '#EF4444', textAlign: 'center', marginBottom: 16, fontSize: 14 },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 44 : 20,
    paddingBottom: 40,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, marginTop: 8 },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  syncStatusBadge: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.01)', borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.05)', marginRight: 8,
  },
  statusIndicatorDot: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
  settingsIconBtn: { padding: 8, marginRight: 6 },
  greetingText: { fontSize: 24, fontWeight: '800' },
  roleBadge: { fontSize: 12, fontWeight: '700', letterSpacing: 1, marginTop: 2 },
  signOutBtn: { padding: 8, borderRadius: 12 },
  bannerCard: { marginBottom: 16, padding: 16, borderLeftWidth: 3, borderLeftColor: '#F59E0B' },
  bannerTitle: { fontSize: 14, fontWeight: '700', marginBottom: 4 },
  inspirationCard: { marginBottom: 20, padding: 16, borderLeftWidth: 3, borderLeftColor: '#A855F7' },
  inspirationHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  inspirationHeadingText: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5, marginLeft: 6 },
  inspirationText: { fontSize: 14, fontStyle: 'italic', lineHeight: 20 },
  inspirationRef: { fontSize: 12, fontWeight: '600', marginTop: 6, textAlign: 'right' },
  settingsPanel: { marginBottom: 20, padding: 16 },
  settingsPanelTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12 },
  settingSwitchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  settingSwitchText: { flex: 1, marginRight: 12 },
  settingLabel: { fontSize: 14, fontWeight: '600' },
  settingDesc: { fontSize: 11, marginTop: 2 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  timerCard: { marginBottom: 20, padding: 20, alignItems: 'center' },
  timerHeading: { fontSize: 14, fontWeight: '600', letterSpacing: 1, textTransform: 'uppercase', opacity: 0.8 },
  timerDigits: { fontSize: 40, fontWeight: '800', marginVertical: 12, fontVariant: ['tabular-nums'] },
  timerActions: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'center' },
  timerControlBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 12 },
  timerResetBtn: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1 },
  timerBtnText: { color: '#FFF', fontSize: 14, fontWeight: '600', marginLeft: 6 },
  statsCard: { marginBottom: 20 },
  sectionTitle: { fontSize: 18, fontWeight: '700', marginBottom: 16 },
  gaugeRow: { alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  progressCircleContainer: { alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  progressNumber: { fontSize: 36, fontWeight: '800' },
  progressMax: { fontSize: 18, fontWeight: '500' },
  progressLabel: { fontSize: 13, marginTop: 2 },
  progressBarContainer: { alignSelf: 'stretch', alignItems: 'center' },
  progressBarBg: { height: 8, borderRadius: 4, alignSelf: 'stretch', overflow: 'hidden', marginBottom: 6 },
  progressBarFill: { height: '100%', borderRadius: 4 },
  progressPercentText: { fontSize: 12, fontWeight: '600' },
  metricsRow: {
    flexDirection: 'row', justifyContent: 'space-around', borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)', paddingTop: 16,
  },
  metricItem: { alignItems: 'center' },
  metricVal: { fontSize: 18, fontWeight: '700', marginTop: 6 },
  metricLabel: { fontSize: 11, marginTop: 1 },
  publisherToggle: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  checkBox: { width: 24, height: 24, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  loggerCard: { marginBottom: 24 },
  loggerTitle: { fontSize: 18, fontWeight: '700', marginBottom: 16 },
  formGroup: { marginBottom: 14 },
  stepperContainer: { marginBottom: 14 },
  counterRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 },
  counterBlock: { flex: 1, marginHorizontal: 4 },
  counterLabel: { fontSize: 13, marginBottom: 6, fontWeight: '500' },
  counterControls: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 12, borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)', backgroundColor: 'rgba(255,255,255,0.01)',
  },
  counterBtn: { padding: 12, alignItems: 'center', justifyContent: 'center' },
  counterValue: { fontSize: 15, fontWeight: '700' },
  notesInput: { fontSize: 15 },
  submitLogBtn: { alignSelf: 'stretch', marginTop: 6 },
  autocompleteContainer: { marginTop: 8 },
  tinyHintLabel: { fontSize: 11, marginBottom: 6, fontWeight: '600' },
  tagScroll: { paddingVertical: 2 },
  tagPill: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, marginRight: 6 },
  tagPillText: { fontSize: 12, fontWeight: '600' },
  presetBlock: { marginTop: 18, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)', paddingTop: 14 },
  presetBlockTitle: { fontSize: 12, fontWeight: '600', marginBottom: 8 },
  presetsRow: { flexDirection: 'row', gap: 8 },
  presetBtn: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.01)',
  },
  presetBtnText: { fontSize: 12, fontWeight: '600' },
  historyContainer: { marginTop: 8 },
  historyHeading: { fontSize: 18, fontWeight: '700', marginBottom: 12 },
  emptyHistory: { textAlign: 'center', paddingVertical: 32, fontSize: 14 },
  historyItemCard: { marginBottom: 12, padding: 14 },
  historyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  historyDate: { fontSize: 14, fontWeight: '600' },
  historyContent: { marginTop: 2 },
  historyStatSnippet: { fontSize: 13 },
  historyPlacedSnippet: { fontSize: 13, fontWeight: '600', marginVertical: 4 },
  historyNote: { fontSize: 12, fontStyle: 'italic', marginTop: 4 },
});
