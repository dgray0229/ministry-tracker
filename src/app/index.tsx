import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  ActivityIndicator, 
  Platform,
  Switch
} from 'react-native';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged 
} from 'firebase/auth';
import { 
  Clock, 
  BookOpen, 
  Tv, 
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
  Bookmark
} from 'lucide-react-native';
import { auth } from '../config/firebase';
import { useSettingsStore } from '../store/useSettingsStore';
import { useDataStore } from '../store/useDataStore';
import { FluidBackground } from '../components/FluidBackground';
import { GlassCard } from '../components/GlassCard';
import { GlassButton } from '../components/GlassButton';
import { GlassInput } from '../components/GlassInput';
import { COLORS } from '../theme';

// Quick Win: Spiritual Inspiration Scriptures & Topics
const INSPIRATION_TEMPLATES = [
  { text: "This good news of the Kingdom will be preached in all the inhabited earth...", ref: "Matthew 24:14", topic: "Kingdom Hope" },
  { text: "Go therefore and make disciples of people of all the nations...", ref: "Matthew 28:19, 20", topic: "Discipleship" },
  { text: "Let your words always be gracious, seasoned with salt...", ref: "Colossians 4:6", topic: "Gracious Conversations" },
  { text: "Always ready to make a defense before everyone that demands of you a reason...", ref: "1 Peter 3:15", topic: "Ready Defense" }
];

// Quick Win: Auto-complete publication tags
const PUBLICATION_TAGS = ["Watchtower", "Awake!", "Enjoy Life!", "Hope Tract", "Love People", "Bible Studies"];

export default function HomeScreen() {
  const { 
    theme, 
    role, 
    monthlyGoalHours, 
    displayName, 
    setDisplayName,
    setSyncEnabled,
    loadSettings,
    
    // MVP settings
    trackUpToTheMinute,
    stopwatchStartTime,
    stopwatchAccumulatedTime,
    setTrackUpToTheMinute,
    setStopwatchStartTime,
    setStopwatchAccumulatedTime
  } = useSettingsStore();

  const { 
    logs, 
    addServiceLog, 
    deleteServiceLog, 
    loadLocalData, 
    setupFirestoreSync,
    isLoading: isSyncingData 
  } = useDataStore();

  // Auth State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [isOfflineOverride, setIsOfflineOverride] = useState(false);
  const [showSettingsPanel, setShowSettingsPanel] = useState(false);

  // Field Logger States
  const [logHours, setLogHours] = useState(1);
  const [logMinutes, setLogMinutes] = useState(0); 
  const [logPlacementsText, setLogPlacementsText] = useState('');
  const [logVideos, setLogVideos] = useState(0);
  const [logNotes, setLogNotes] = useState('');
  const [isLogging, setIsLogging] = useState(false);

  // Stopwatch UI Timer States
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [timerDisplay, setTimerDisplay] = useState('00:00:00');
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Quick Win: Dynamic Inspiration Scripture selection
  const [currentInspiration, setCurrentInspiration] = useState(INSPIRATION_TEMPLATES[0]);

  // Init Settings and Sync Caches
  useEffect(() => {
    const initApp = async () => {
      await loadSettings();
      await loadLocalData();
      // Select random inspiration
      const randomIdx = Math.floor(Math.random() * INSPIRATION_TEMPLATES.length);
      setCurrentInspiration(INSPIRATION_TEMPLATES[randomIdx]);
    };
    initApp();
  }, []);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setIsAuthenticated(true);
        setSyncEnabled(true);
        const syncCleanup = setupFirestoreSync(user.uid);
        return () => syncCleanup();
      } else {
        setIsAuthenticated(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // --- STOPWATCH LOGIC ---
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
        const now = new Date().getTime();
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
    
    return [
      hrs.toString().padStart(2, '0'),
      mins.toString().padStart(2, '0'),
      secs.toString().padStart(2, '0')
    ].join(':');
  };

  const handleStartTimer = async () => {
    const start = new Date().toISOString();
    await setStopwatchStartTime(start);
  };

  const handlePauseTimer = async () => {
    if (stopwatchStartTime) {
      const start = new Date(stopwatchStartTime).getTime();
      const now = new Date().getTime();
      const elapsed = now - start;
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
      const start = new Date(stopwatchStartTime).getTime();
      const now = new Date().getTime();
      finalElapsed += (now - start);
    }

    const totalMins = Math.floor(finalElapsed / 1000 / 60);
    
    if (totalMins <= 0) {
      alert("Timer duration is too short to log. Minimum 1 minute required.");
      return;
    }

    if (trackUpToTheMinute) {
      const loggedHours = Math.floor(totalMins / 60);
      const loggedMinutes = totalMins % 60;
      setLogHours(loggedHours);
      setLogMinutes(loggedMinutes);
    } else {
      const quarters = Math.round(totalMins / 15);
      const mappedHours = Math.max(0.25, quarters * 0.25);
      setLogHours(mappedHours);
    }

    await handleResetTimer();
    alert(`Stopwatch logged! Time loaded in form: ${totalMins} minutes.`);
  };

  // --- SUBMIT SERVICE LOG ---
  const handleLogSubmit = async () => {
    setIsLogging(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      
      let computedHours = logHours;
      if (trackUpToTheMinute) {
        computedHours = logHours + (logMinutes / 60);
      }

      await addServiceLog({
        date: today,
        hours: Number(computedHours.toFixed(2)),
        placements: logPlacementsText,
        videos: logVideos,
        returnVisitsCount: 0,
        notes: logNotes,
        category: 'public',
      });

      // Reset logger fields
      setLogHours(1);
      setLogMinutes(0);
      setLogPlacementsText('');
      setLogVideos(0);
      setLogNotes('');
    } catch (e) {
      console.error(e);
    } finally {
      setIsLogging(false);
    }
  };

  // --- Quick Win: Quick Log Preset templates ---
  const handleApplyPreset = async (presetHours: number, presetPlacements: string) => {
    setIsLogging(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      await addServiceLog({
        date: today,
        hours: presetHours,
        placements: presetPlacements,
        videos: 0,
        returnVisitsCount: 0,
        notes: 'Preaching service preset template log.',
        category: 'public',
      });
      alert(`Preset log created: ${presetHours} hours logged!`);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLogging(false);
    }
  };

  // --- Quick Win: Auto-complete placements quick tag appender ---
  const handleAddPlacementTag = (tag: string) => {
    if (logPlacementsText) {
      // Append nicely with comma separation
      setLogPlacementsText(prev => {
        const trimmed = prev.trim();
        if (trimmed.endsWith(',')) {
          return `${trimmed} 1 ${tag}`;
        }
        return `${trimmed}, 1 ${tag}`;
      });
    } else {
      setLogPlacementsText(`1 ${tag}`);
    }
  };

  // --- Quick Win: Force cloud sync handler ---
  const handleManualSyncPush = async () => {
    const user = auth.currentUser;
    if (!user) {
      alert("Please sign in to enable database sync.");
      return;
    }
    setupFirestoreSync(user.uid);
    alert("Live cloud sync synchronizing now...");
  };

  // --- PLACEMENT TEXT PARSER ---
  const calculatePlacementsSum = (text: string): number => {
    if (!text) return 0;
    const numbers = text.match(/\d+/g);
    if (numbers) {
      return numbers.map(Number).reduce((sum, n) => sum + n, 0);
    }
    return text.trim().split(',').filter(x => x.trim().length > 0).length;
  };

  // --- CUMULATIVE ANALYTICS CALCULATIONS ---
  const currentMonthStr = new Date().toISOString().slice(0, 7);
  const currentMonthLogs = logs.filter(log => log.date.startsWith(currentMonthStr));
  
  const totalHours = currentMonthLogs.reduce((sum, log) => sum + log.hours, 0);
  const totalPlacementsCount = currentMonthLogs.reduce((sum, log) => sum + calculatePlacementsSum(log.placements), 0);
  const totalVideos = currentMonthLogs.reduce((sum, log) => sum + log.videos, 0);
  const hourProgress = monthlyGoalHours > 0 ? (totalHours / monthlyGoalHours) * 100 : 0;

  const isDark = theme === 'dark';
  const currentColors = isDark ? COLORS.dark : COLORS.light;

  if (isAuthenticated === null) {
    return (
      <View style={[styles.loadingCenter, { backgroundColor: COLORS.dark.canvas }]}>
        <ActivityIndicator size="large" color={COLORS.dark.accentPurple} />
      </View>
    );
  }

  // --- 1. SIGN IN SCREEN ---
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

              <TouchableOpacity 
                onPress={() => setIsLoginMode(!isLoginMode)}
                style={styles.toggleAuthMode}
              >
                <Text style={{ color: currentColors.accentCyan, textAlign: 'center' }}>
                  {isLoginMode ? "Don't have an account? Sign Up" : 'Already have an account? Sign In'}
                </Text>
              </TouchableOpacity>
            </GlassCard>

            <TouchableOpacity 
              onPress={() => setIsOfflineOverride(true)}
              style={styles.offlineBtn}
            >
              <Text style={{ color: currentColors.textSecondary, textDecorationLine: 'underline' }}>
                Skip Login & Use Offline
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </FluidBackground>
    );
  }

  // --- 2. MAIN APP DASHBOARD SCREEN ---
  return (
    <FluidBackground>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        
        {/* Dynamic header greeting */}
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.greetingText, { color: currentColors.textPrimary }]}>
              Hello, {displayName || auth.currentUser?.email?.split('@')[0] || 'Publisher'}
            </Text>
            <Text style={[styles.roleBadge, { color: currentColors.accentCyan }]}>
              {role.toUpperCase().replace('-', ' ')}
            </Text>
          </View>
          <View style={styles.headerActions}>
            
            {/* Quick Win: Online Sync Status indicator and Force Sync trigger */}
            {auth.currentUser ? (
              <TouchableOpacity 
                onPress={handleManualSyncPush}
                style={styles.syncStatusBadge}
              >
                <View style={[styles.statusIndicatorDot, { backgroundColor: isSyncingData ? '#F59E0B' : '#10B981' }]} />
                <CloudLightning size={16} color={currentColors.textSecondary} />
              </TouchableOpacity>
            ) : (
              <View style={styles.syncStatusBadge}>
                <View style={[styles.statusIndicatorDot, { backgroundColor: '#94A3B8' }]} />
                <Text style={{ fontSize: 10, color: currentColors.textSecondary }}>Offline</Text>
              </View>
            )}

            <TouchableOpacity 
              onPress={() => setShowSettingsPanel(!showSettingsPanel)} 
              style={styles.settingsIconBtn}
            >
              <Sliders size={20} color={currentColors.textSecondary} />
            </TouchableOpacity>
            
            <TouchableOpacity onPress={handleSignOut} style={styles.signOutBtn}>
              <LogOut size={20} color={currentColors.textSecondary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Quick Win: Beautiful Dynamic Scripture Inspiration Box */}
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
          <Text style={[styles.inspirationRef, { color: currentColors.accentPurple }]}>
            — {currentInspiration.ref}
          </Text>
        </GlassCard>

        {/* Dynamic Settings Toggles */}
        {showSettingsPanel && (
          <GlassCard style={styles.settingsPanel}>
            <Text style={[styles.settingsPanelTitle, { color: currentColors.textPrimary }]}>MVP Settings</Text>
            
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
          </GlassCard>
        )}

        {/* STOPWATCH TIMER GLASS CARD */}
        <GlassCard style={styles.timerCard}>
          <Text style={[styles.timerHeading, { color: currentColors.textPrimary }]}>Active Field Timer</Text>
          <Text style={[styles.timerDigits, { color: currentColors.textPrimary }]}>{timerDisplay}</Text>
          
          <View style={styles.timerActions}>
            {!isTimerRunning ? (
              <TouchableOpacity 
                onPress={handleStartTimer}
                style={[styles.timerControlBtn, { backgroundColor: currentColors.accentCyan }]}
              >
                <Play size={20} color="#FFF" />
                <Text style={styles.timerBtnText}>Start Timer</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity 
                onPress={handlePauseTimer}
                style={[styles.timerControlBtn, { backgroundColor: '#F59E0B' }]}
              >
                <Pause size={20} color="#FFF" />
                <Text style={styles.timerBtnText}>Pause</Text>
              </TouchableOpacity>
            )}

            {(stopwatchStartTime || stopwatchAccumulatedTime > 0) && (
              <>
                <TouchableOpacity 
                  onPress={handleStopAndLogTimer}
                  style={[styles.timerControlBtn, { backgroundColor: currentColors.accentPurple }]}
                >
                  <Square size={16} color="#FFF" />
                  <Text style={styles.timerBtnText}>Stop & Log</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  onPress={handleResetTimer}
                  style={[styles.timerResetBtn, { borderColor: currentColors.glassBorder }]}
                >
                  <Text style={{ color: currentColors.textSecondary, fontSize: 13 }}>Reset</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </GlassCard>

        {/* Monthly progress stats gauges */}
        <GlassCard style={styles.statsCard}>
          <Text style={[styles.sectionTitle, { color: currentColors.textPrimary }]}>This Month's Progress</Text>
          
          <View style={styles.gaugeRow}>
            <View style={styles.progressCircleContainer}>
              <Text style={[styles.progressNumber, { color: currentColors.textPrimary }]}>
                {totalHours.toFixed(trackUpToTheMinute ? 2 : 1)}
                <Text style={[styles.progressMax, { color: currentColors.textSecondary }]}>/{monthlyGoalHours}h</Text>
              </Text>
              <Text style={[styles.progressLabel, { color: currentColors.textSecondary }]}>Hours Logged</Text>
            </View>
            
            <View style={styles.progressBarContainer}>
              <View style={[styles.progressBarBg, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)' }]}>
                <View 
                  style={[
                    styles.progressBarFill, 
                    { 
                      width: `${Math.min(hourProgress, 100)}%`,
                      backgroundColor: currentColors.accentPurple
                    }
                  ]} 
                />
              </View>
              <Text style={[styles.progressPercentText, { color: currentColors.accentCyan }]}>
                {Math.round(hourProgress)}% reached
              </Text>
            </View>
          </View>

          {/* Metrics summary row */}
          <View style={styles.metricsRow}>
            <View style={styles.metricItem}>
              <BookOpen size={20} color={currentColors.accentCyan} />
              <Text style={[styles.metricVal, { color: currentColors.textPrimary }]}>{totalPlacementsCount}</Text>
              <Text style={[styles.metricLabel, { color: currentColors.textSecondary }]}>Placements</Text>
            </View>
            
            <View style={styles.metricItem}>
              <Tv size={20} color={currentColors.accentCyan} />
              <Text style={[styles.metricVal, { color: currentColors.textPrimary }]}>{totalVideos}</Text>
              <Text style={[styles.metricLabel, { color: currentColors.textSecondary }]}>Showings</Text>
            </View>

            <View style={styles.metricItem}>
              <Users size={20} color={currentColors.accentCyan} />
              <Text style={[styles.metricVal, { color: currentColors.textPrimary }]}>
                {logs.length > 0 ? logs[0].returnVisitsCount : 0}
              </Text>
              <Text style={[styles.metricLabel, { color: currentColors.textSecondary }]}>Visits</Text>
            </View>
          </View>
        </GlassCard>

        {/* SERVICE LOGGER WIDGET */}
        <GlassCard style={styles.loggerCard}>
          <Text style={[styles.loggerTitle, { color: currentColors.textPrimary }]}>Log Today's Service</Text>
          
          {/* Hour selection - adapts based on precision trackUpToTheMinute settings */}
          {!trackUpToTheMinute ? (
            // 15-Minute Increments mode (0.25, 0.5, 0.75, etc.)
            <View style={styles.stepperContainer}>
              <Text style={[styles.counterLabel, { color: currentColors.textSecondary }]}>Time (15-min intervals)</Text>
              <View style={styles.counterControls}>
                <TouchableOpacity 
                  onPress={() => setLogHours(Math.max(0.25, logHours - 0.25))}
                  style={[styles.counterBtn, { borderColor: currentColors.glassBorder }]}
                >
                  <Minus size={18} color={currentColors.textPrimary} />
                </TouchableOpacity>
                <Text style={[styles.counterValue, { color: currentColors.textPrimary }]}>
                  {logHours.toFixed(2)}h ({Math.round(logHours * 60)}m)
                </Text>
                <TouchableOpacity 
                  onPress={() => setLogHours(logHours + 0.25)}
                  style={[styles.counterBtn, { borderColor: currentColors.glassBorder }]}
                >
                  <Plus size={18} color={currentColors.textPrimary} />
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            // Up to the Minute mode (Dual selectors)
            <View style={styles.counterRow}>
              <View style={styles.counterBlock}>
                <Text style={[styles.counterLabel, { color: currentColors.textSecondary }]}>Hours</Text>
                <View style={styles.counterControls}>
                  <TouchableOpacity 
                    onPress={() => setLogHours(Math.max(0, logHours - 1))}
                    style={[styles.counterBtn, { borderColor: currentColors.glassBorder }]}
                  >
                    <Minus size={18} color={currentColors.textPrimary} />
                  </TouchableOpacity>
                  <Text style={[styles.counterValue, { color: currentColors.textPrimary }]}>{logHours}</Text>
                  <TouchableOpacity 
                    onPress={() => setLogHours(logHours + 1)}
                    style={[styles.counterBtn, { borderColor: currentColors.glassBorder }]}
                  >
                    <Plus size={18} color={currentColors.textPrimary} />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.counterBlock}>
                <Text style={[styles.counterLabel, { color: currentColors.textSecondary }]}>Minutes</Text>
                <View style={styles.counterControls}>
                  <TouchableOpacity 
                    onPress={() => setLogMinutes(Math.max(0, logMinutes - 1))}
                    style={[styles.counterBtn, { borderColor: currentColors.glassBorder }]}
                  >
                    <Minus size={18} color={currentColors.textPrimary} />
                  </TouchableOpacity>
                  <Text style={[styles.counterValue, { color: currentColors.textPrimary }]}>{logMinutes}</Text>
                  <TouchableOpacity 
                    onPress={() => setLogMinutes(Math.min(59, logMinutes + 1))}
                    style={[styles.counterBtn, { borderColor: currentColors.glassBorder }]}
                  >
                    <Plus size={18} color={currentColors.textPrimary} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}

          {/* Placements - text-based input instead of simple count spinners */}
          <View style={styles.formGroup}>
            <Text style={[styles.counterLabel, { color: currentColors.textSecondary, marginBottom: 8 }]}>
              Publications / Placements (Text Input)
            </Text>
            <GlassInput
              placeholder="e.g. 2 Watchtowers, 1 Hope tract"
              value={logPlacementsText}
              onChangeText={setLogPlacementsText}
              style={styles.notesInput}
            />
            
            {/* Quick Win: Clickable Autocomplete placement tags pills */}
            <View style={styles.autocompleteContainer}>
              <Text style={[styles.tinyHintLabel, { color: currentColors.textSecondary }]}>Tap standard tags to add:</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tagScroll}>
                {PUBLICATION_TAGS.map(tag => (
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

          {/* Videos showings spinner */}
          <View style={styles.stepperContainer}>
            <Text style={[styles.counterLabel, { color: currentColors.textSecondary }]}>Video Showings</Text>
            <View style={styles.counterControls}>
              <TouchableOpacity 
                onPress={() => setLogVideos(Math.max(0, logVideos - 1))}
                style={[styles.counterBtn, { borderColor: currentColors.glassBorder }]}
              >
                <Minus size={18} color={currentColors.textPrimary} />
              </TouchableOpacity>
              <Text style={[styles.counterValue, { color: currentColors.textPrimary }]}>{logVideos}</Text>
              <TouchableOpacity 
                onPress={() => setLogVideos(logVideos + 1)}
                style={[styles.counterBtn, { borderColor: currentColors.glassBorder }]}
              >
                <Plus size={18} color={currentColors.textPrimary} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Notes description input */}
          <View style={styles.formGroup}>
            <Text style={[styles.counterLabel, { color: currentColors.textSecondary, marginBottom: 8 }]}>
              Service Log Notes
            </Text>
            <GlassInput
              placeholder="Activity notes (territory, resident discussion details)"
              value={logNotes}
              onChangeText={setLogNotes}
              style={styles.notesInput}
            />
          </View>

          <GlassButton
            title="Log Active Service"
            onPress={handleLogSubmit}
            variant="accent"
            disabled={isLogging}
            style={styles.submitLogBtn}
          />

          {/* Quick Win: One-tap Quick-log Preset Templates */}
          <View style={styles.presetBlock}>
            <Text style={[styles.presetBlockTitle, { color: currentColors.textSecondary }]}>One-Tap Log Templates</Text>
            <View style={styles.presetsRow}>
              <TouchableOpacity 
                onPress={() => handleApplyPreset(1, '1 Watchtower')}
                style={[styles.presetBtn, { borderColor: currentColors.glassBorder }]}
              >
                <Zap size={13} color={currentColors.accentCyan} style={{ marginRight: 4 }} />
                <Text style={[styles.presetBtnText, { color: currentColors.textPrimary }]}>1h + placement</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                onPress={() => handleApplyPreset(2, '')}
                style={[styles.presetBtn, { borderColor: currentColors.glassBorder }]}
              >
                <Zap size={13} color={currentColors.accentCyan} style={{ marginRight: 4 }} />
                <Text style={[styles.presetBtnText, { color: currentColors.textPrimary }]}>2h (no pl.)</Text>
              </TouchableOpacity>
            </View>
          </View>

        </GlassCard>

        {/* Service history list */}
        <View style={styles.historyContainer}>
          <Text style={[styles.historyHeading, { color: currentColors.textPrimary }]}>Service History</Text>
          {currentMonthLogs.length === 0 ? (
            <Text style={[styles.emptyHistory, { color: currentColors.textSecondary }]}>
              No service logs recorded for this month.
            </Text>
          ) : (
            currentMonthLogs.slice().reverse().map(log => (
              <GlassCard key={log.id} style={styles.historyItemCard}>
                <View style={styles.historyHeader}>
                  <Text style={[styles.historyDate, { color: currentColors.textPrimary }]}>{log.date}</Text>
                  <TouchableOpacity onPress={() => deleteServiceLog(log.id)}>
                    <Text style={{ color: '#EF4444', fontSize: 13 }}>Delete</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.historyContent}>
                  <Text style={[styles.historyStatSnippet, { color: currentColors.textSecondary }]}>
                    🕒 {log.hours.toFixed(2)}h  •  🎥 {log.videos} showings
                  </Text>
                  {log.placements ? (
                    <Text style={[styles.historyPlacedSnippet, { color: currentColors.accentCyan }]}>
                      📚 Placed: {log.placements}
                    </Text>
                  ) : null}
                  {log.notes ? (
                    <Text style={[styles.historyNote, { color: currentColors.textSecondary }]}>
                      "{log.notes}"
                    </Text>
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
  loadingCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authScroll: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  authContainer: {
    paddingHorizontal: 24,
    paddingVertical: 40,
    alignItems: 'stretch',
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logoIcon: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 6,
    marginBottom: 16,
  },
  brandTitle: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  brandSubtitle: {
    fontSize: 14,
    marginTop: 4,
    textAlign: 'center',
  },
  authCard: {
    padding: 24,
  },
  authCardTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 20,
    textAlign: 'center',
  },
  authField: {
    marginBottom: 16,
  },
  authSubmitBtn: {
    marginTop: 8,
  },
  authLoader: {
    marginVertical: 14,
  },
  toggleAuthMode: {
    marginTop: 18,
    padding: 8,
  },
  offlineBtn: {
    marginTop: 24,
    alignSelf: 'center',
    padding: 12,
  },
  errorText: {
    color: '#EF4444',
    textAlign: 'center',
    marginBottom: 16,
    fontSize: 14,
  },
  
  // Dashboard Layout
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 44 : 20,
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
    marginTop: 8,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  syncStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.01)',
    borderWidth: 0.5,
    borderColor: 'rgba(255,255,255,0.05)',
    marginRight: 8,
  },
  statusIndicatorDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  settingsIconBtn: {
    padding: 8,
    marginRight: 6,
  },
  greetingText: {
    fontSize: 24,
    fontWeight: '800',
  },
  roleBadge: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 2,
  },
  signOutBtn: {
    padding: 8,
    borderRadius: 12,
  },
  
  // Dynamic Inspiration Board
  inspirationCard: {
    marginBottom: 20,
    padding: 16,
    borderLeftWidth: 3,
    borderLeftColor: '#A855F7',
  },
  inspirationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  inspirationHeadingText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginLeft: 6,
  },
  inspirationText: {
    fontSize: 14,
    fontStyle: 'italic',
    lineHeight: 20,
  },
  inspirationRef: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 6,
    textAlign: 'right',
  },

  // Settings Panel
  settingsPanel: {
    marginBottom: 20,
    padding: 16,
  },
  settingsPanelTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  settingSwitchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settingSwitchText: {
    flex: 1,
    marginRight: 12,
  },
  settingLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  settingDesc: {
    fontSize: 11,
    marginTop: 2,
  },

  // Stopwatch Timer Card
  timerCard: {
    marginBottom: 20,
    padding: 20,
    alignItems: 'center',
  },
  timerHeading: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 1,
    textTransform: 'uppercase',
    opacity: 0.8,
  },
  timerDigits: {
    fontSize: 40,
    fontWeight: '800',
    marginVertical: 12,
    fontVariant: ['tabular-nums'],
  },
  timerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  timerControlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  timerResetBtn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  timerBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  
  // Stats summary dashboard card
  statsCard: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
  },
  gaugeRow: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  progressCircleContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  progressNumber: {
    fontSize: 36,
    fontWeight: '800',
  },
  progressMax: {
    fontSize: 18,
    fontWeight: '500',
  },
  progressLabel: {
    fontSize: 13,
    marginTop: 2,
  },
  progressBarContainer: {
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  progressBarBg: {
    height: 8,
    borderRadius: 4,
    alignSelf: 'stretch',
    overflow: 'hidden',
    marginBottom: 6,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressPercentText: {
    fontSize: 12,
    fontWeight: '600',
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
    paddingTop: 16,
  },
  metricItem: {
    alignItems: 'center',
  },
  metricVal: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 6,
  },
  metricLabel: {
    fontSize: 11,
    marginTop: 1,
  },
  
  // Logger Card Styles
  loggerCard: {
    marginBottom: 24,
  },
  loggerTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
  },
  formGroup: {
    marginBottom: 14,
  },
  stepperContainer: {
    marginBottom: 14,
  },
  counterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  counterBlock: {
    flex: 1,
    marginHorizontal: 4,
  },
  counterLabel: {
    fontSize: 13,
    marginBottom: 6,
    fontWeight: '500',
  },
  counterControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    backgroundColor: 'rgba(255,255,255,0.01)',
  },
  counterBtn: {
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterValue: {
    fontSize: 15,
    fontWeight: '700',
  },
  notesInput: {
    fontSize: 15,
  },
  submitLogBtn: {
    alignSelf: 'stretch',
    marginTop: 6,
  },
  
  // Autocomplete publication pills
  autocompleteContainer: {
    marginTop: 8,
  },
  tinyHintLabel: {
    fontSize: 11,
    marginBottom: 6,
    fontWeight: '600',
  },
  tagScroll: {
    paddingVertical: 2,
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginRight: 6,
  },
  tagPillText: {
    fontSize: 12,
    fontWeight: '600',
  },

  // Templates
  presetBlock: {
    marginTop: 18,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
    paddingTop: 14,
  },
  presetBlockTitle: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  presetsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  presetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.01)',
  },
  presetBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  
  // History items list
  historyContainer: {
    marginTop: 8,
  },
  historyHeading: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
  },
  emptyHistory: {
    textAlign: 'center',
    paddingVertical: 32,
    fontSize: 14,
  },
  historyItemCard: {
    marginBottom: 12,
    padding: 14,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  historyDate: {
    fontSize: 14,
    fontWeight: '600',
  },
  historyContent: {
    marginTop: 2,
  },
  historyStatSnippet: {
    fontSize: 13,
  },
  historyPlacedSnippet: {
    fontSize: 13,
    fontWeight: '600',
    marginVertical: 4,
  },
  historyNote: {
    fontSize: 12,
    fontStyle: 'italic',
    marginTop: 4,
  },
});
