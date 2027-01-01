import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  ActivityIndicator,
  Linking,
} from 'react-native';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import * as Calendar from 'expo-calendar';
import {
  Users,
  Plus,
  Minus,
  Check,
  Compass,
  Search,
  Navigation,
  Map,
  Home,
  RotateCcw,
  Bell,
  Calendar as CalendarIcon,
  Share2,
} from 'lucide-react-native';
import { useDataStore, ReturnVisit } from '../store/useDataStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { FluidBackground } from '../components/FluidBackground';
import { GlassCard } from '../components/GlassCard';
import { GlassButton } from '../components/GlassButton';
import { GlassInput } from '../components/GlassInput';
import { ContactMap } from '../components/ContactMap';
import { AppLockGate } from '../components/AppLockGate';
import { TerritoryPanel } from '../components/TerritoryPanel';
import { COLORS } from '../theme';
import { confirmAction, showAlert } from '../lib/alerts';
import { shareText } from '../lib/share';
import { currentMonthKey, daysSinceVisit, isDueVisit, lastVisitedSortValue, todayISO } from '../lib/ministry';

type SortMode = 'due' | 'last-visited' | 'name';
type PanelMode = 'visits' | 'territories';

export default function ExploreScreen() {
  const { theme, notAtHomeCount, setNotAtHomeCount } = useSettingsStore();
  const {
    returnVisits,
    addReturnVisit,
    updateReturnVisit,
    addVisitHistory,
    deleteReturnVisit,
    toggleStudyMonth,
  } = useDataStore();

  const isDark = theme === 'dark';
  const currentColors = isDark ? COLORS.dark : COLORS.light;
  const monthKey = currentMonthKey();

  const [panel, setPanel] = useState<PanelMode>('visits');
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('due');
  const [selectedRV, setSelectedRV] = useState<ReturnVisit | null>(null);
  const [isAddingHistory, setIsAddingHistory] = useState(false);
  const [showMapView, setShowMapView] = useState(true);

  const [newName, setNewName] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [isStudy, setIsStudy] = useState(false);
  const [firstTopic, setFirstTopic] = useState('');
  const [nextTopic, setNextTopic] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);
  const [newCoords, setNewCoords] = useState<{ lat: number | null; lng: number | null }>({ lat: null, lng: null });
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');

  const [historyNotes, setHistoryNotes] = useState('');
  const [historyPlaced, setHistoryPlaced] = useState('');
  const [nextTopicDraft, setNextTopicDraft] = useState('');

  const [scheduleDaysOffset, setScheduleDaysOffset] = useState<number>(7);
  const [scheduleHour, setScheduleHour] = useState<number>(10);
  const [addToPhoneCalendar, setAddToPhoneCalendar] = useState<boolean>(true);
  const [isSchedulingNotification, setIsSchedulingNotification] = useState(false);

  const triggerHaptic = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  };

  const handleIncrementNotAtHome = async () => {
    triggerHaptic();
    await setNotAtHomeCount(notAtHomeCount + 1);
  };

  const handleDecrementNotAtHome = async () => {
    if (notAtHomeCount <= 0) return;
    triggerHaptic();
    await setNotAtHomeCount(notAtHomeCount - 1);
  };

  const handleResetNotAtHome = async () => {
    triggerHaptic();
    confirmAction('Reset Counter', 'Clear your current Not-at-Home tally?', async () => {
      await setNotAtHomeCount(0);
    }, 'Reset');
  };

  const handleLaunchNavigation = (rv: ReturnVisit) => {
    if (!rv.latitude || !rv.longitude) {
      const query = encodeURIComponent(rv.address);
      const url = Platform.select({
        ios: `maps://app?q=${query}`,
        android: `geo:0,0?q=${query}`,
        default: `https://www.google.com/maps/search/?api=1&query=${query}`,
      });
      Linking.openURL(url!).catch(() => showAlert('Error', 'Unable to launch map app.'));
      return;
    }

    const { latitude, longitude } = rv;
    const url = Platform.select({
      ios: `maps://app?daddr=${latitude},${longitude}`,
      android: `google.navigation:q=${latitude},${longitude}`,
      default: `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`,
    });

    Linking.openURL(url!).catch(() => {
      Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`).catch(() =>
        showAlert('Error', 'Unable to launch map app.')
      );
    });
  };

  const fetchCurrentLocation = async () => {
    setGpsLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        showAlert('Permission Denied', 'GPS coordinates require location access permissions.');
        return;
      }
      const location = await Location.getCurrentPositionAsync({});
      setNewCoords({ lat: location.coords.latitude, lng: location.coords.longitude });
    } catch (e) {
      console.error(e);
      showAlert('GPS Error', 'Failed to retrieve high-accuracy coordinates.');
    } finally {
      setGpsLoading(false);
    }
  };

  const handleCreateRV = async () => {
    if (!newName || !newAddress) {
      showAlert('Incomplete Fields', 'Please specify a name and address.');
      return;
    }

    const parsedLat = manualLat.trim() ? Number(manualLat) : newCoords.lat;
    const parsedLng = manualLng.trim() ? Number(manualLng) : newCoords.lng;
    if ((manualLat.trim() || manualLng.trim()) && (Number.isNaN(parsedLat) || Number.isNaN(parsedLng))) {
      showAlert('Invalid GPS', 'Latitude and longitude must be numbers.');
      return;
    }

    try {
      await addReturnVisit({
        name: newName,
        address: newAddress,
        latitude: parsedLat ?? null,
        longitude: parsedLng ?? null,
        publicationsPlaced: [],
        topicsDiscussed: firstTopic ? [firstTopic] : [],
        nextTopicToDiscuss: nextTopic ? [nextTopic] : [],
        scheduledDate: null,
        status: 'active',
        isBibleStudy: isStudy,
        studiedMonths: [],
      });

      setNewName('');
      setNewAddress('');
      setFirstTopic('');
      setNextTopic('');
      setIsStudy(false);
      setNewCoords({ lat: null, lng: null });
      setManualLat('');
      setManualLng('');
      setIsAddingNew(false);
    } catch (e) {
      console.error(e);
    }
  };

  const submitVisitHistory = async () => {
    if (!selectedRV || !historyNotes) {
      showAlert('Required', 'Please write discussion notes before saving.');
      return;
    }

    try {
      await addVisitHistory(selectedRV.id, {
        date: todayISO(),
        notes: historyNotes,
        placed: historyPlaced ? historyPlaced.split(',').map((p) => p.trim()) : [],
      });
      if (nextTopicDraft.trim()) {
        await updateReturnVisit(selectedRV.id, { nextTopicToDiscuss: [nextTopicDraft.trim()] });
      }
      const updatedItem = useDataStore.getState().returnVisits.find((rv) => rv.id === selectedRV.id);
      if (updatedItem) setSelectedRV(updatedItem);
      setHistoryNotes('');
      setHistoryPlaced('');
      setNextTopicDraft('');
      setIsAddingHistory(false);
    } catch (e) {
      console.error(e);
    }
  };

  const handleShareContact = async (rv: ReturnVisit) => {
    const message = [
      `Return visit: ${rv.name}`,
      `Address: ${rv.address}`,
      rv.nextTopicToDiscuss?.length ? `Next topic: ${rv.nextTopicToDiscuss.join(', ')}` : null,
      rv.lastVisited ? `Last visited: ${rv.lastVisited}` : 'Last visited: never',
      rv.latitude && rv.longitude ? `GPS: ${rv.latitude}, ${rv.longitude}` : null,
      rv.isBibleStudy ? 'Bible study: yes' : 'Bible study: no',
    ]
      .filter(Boolean)
      .join('\n');
    await shareText(rv.name, message);
  };

  const handleScheduleReminder = async () => {
    if (!selectedRV) return;
    setIsSchedulingNotification(true);
    triggerHaptic();

    try {
      const triggerTime = new Date();
      triggerTime.setDate(triggerTime.getDate() + scheduleDaysOffset);
      triggerTime.setHours(scheduleHour, 0, 0, 0);

      const formattedDate = todayISO(triggerTime);
      const formattedTime = `${scheduleHour}:00 ${scheduleHour >= 12 ? 'PM' : 'AM'}`;

      if (Platform.OS !== 'web') {
        const { status: pushStatus } = await Notifications.requestPermissionsAsync();
        if (pushStatus === 'granted') {
          await Notifications.scheduleNotificationAsync({
            content: {
              title: 'Ministry Return Visit Reminder',
              body: `Reminder: You scheduled a return visit with ${selectedRV.name} today at ${selectedRV.address}!`,
              sound: true,
              data: { visitId: selectedRV.id },
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: triggerTime,
            },
          });
        }
      }

      if (addToPhoneCalendar && Platform.OS !== 'web') {
        const { status: calStatus } = await Calendar.requestCalendarPermissionsAsync();
        if (calStatus === 'granted') {
          const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
          const defaultCalendar = calendars.find((c) => c.allowsModifications) || calendars[0];
          if (defaultCalendar) {
            const startDate = new Date(triggerTime);
            const endDate = new Date(triggerTime);
            endDate.setHours(endDate.getHours() + 1);
            await Calendar.createEventAsync(defaultCalendar.id, {
              title: `Return Visit - ${selectedRV.name}`,
              startDate,
              endDate,
              location: selectedRV.address,
              notes: `Ministry visit scheduled from MyTime app. Discuss: ${selectedRV.nextTopicToDiscuss?.join(', ') || 'Bible topic'}`,
              alarms: [{ relativeOffset: -30 }],
            });
          }
        } else {
          showAlert('Calendar Permission Denied', 'Local push alerts will trigger, but calendar events could not be created.');
        }
      }

      await updateReturnVisit(selectedRV.id, {
        scheduledDate: `${formattedDate} at ${formattedTime}`,
      });
      setSelectedRV((prev) => (prev ? { ...prev, scheduledDate: `${formattedDate} at ${formattedTime}` } : null));
      showAlert('Reminder Scheduled', `Successfully set alert for ${selectedRV.name} on ${formattedDate} at ${formattedTime}!`);
    } catch (e) {
      console.error(e);
      showAlert('Scheduling Failed', 'Failed to schedule local calendar reminder.');
    } finally {
      setIsSchedulingNotification(false);
    }
  };

  const filteredRVs = useMemo(() => {
    const searched = returnVisits.filter(
      (rv) =>
        rv.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        rv.address.toLowerCase().includes(searchQuery.toLowerCase())
    );
    return searched.slice().sort((a, b) => {
      if (sortMode === 'name') return a.name.localeCompare(b.name);
      if (sortMode === 'last-visited') return lastVisitedSortValue(a) - lastVisitedSortValue(b);
      const dueDelta = Number(isDueVisit(b)) - Number(isDueVisit(a));
      if (dueDelta !== 0) return dueDelta;
      return lastVisitedSortValue(a) - lastVisitedSortValue(b);
    });
  }, [returnVisits, searchQuery, sortMode]);

  const refreshSelected = (id: string) => {
    const updated = useDataStore.getState().returnVisits.find((rv) => rv.id === id) ?? null;
    setSelectedRV(updated);
  };

  return (
    <FluidBackground>
      <AppLockGate>
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.headerRow}>
            <Text style={[styles.title, { color: currentColors.textPrimary }]}>Return Visits</Text>
            <View style={styles.headerActions}>
              <TouchableOpacity
                onPress={() => setShowMapView(!showMapView)}
                style={[styles.mapToggleBtn, { borderColor: currentColors.glassBorder }]}
              >
                <Map size={20} color={showMapView ? currentColors.accentCyan : currentColors.textSecondary} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setIsAddingNew(!isAddingNew)}
                style={[styles.addBtn, { backgroundColor: currentColors.accentPurple }]}
              >
                <Plus size={20} color="#FFF" />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.chipRow}>
            {(['visits', 'territories'] as PanelMode[]).map((mode) => (
              <TouchableOpacity
                key={mode}
                onPress={() => setPanel(mode)}
                style={[
                  styles.chip,
                  {
                    borderColor: currentColors.glassBorder,
                    backgroundColor: panel === mode ? currentColors.accentPurple : 'transparent',
                  },
                ]}
              >
                <Text style={{ color: panel === mode ? '#FFF' : currentColors.textPrimary, fontSize: 12 }}>
                  {mode === 'visits' ? 'Contacts' : 'Territories'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {panel === 'territories' ? (
            <TerritoryPanel />
          ) : (
            <>
              <GlassCard style={styles.notAtHomeCard}>
                <View style={styles.notAtHomeHeader}>
                  <Home size={18} color={currentColors.accentCyan} />
                  <Text style={[styles.notAtHomeTitleText, { color: currentColors.textPrimary }]}>
                    Territory Not-at-Home Tally
                  </Text>
                </View>
                <View style={styles.notAtHomeBody}>
                  <View style={styles.tallyControls}>
                    <TouchableOpacity onPress={handleDecrementNotAtHome} style={[styles.tallyBtn, { borderColor: currentColors.glassBorder }]}>
                      <Minus size={18} color={currentColors.textPrimary} />
                    </TouchableOpacity>
                    <Text style={[styles.tallyValueText, { color: currentColors.textPrimary }]}>{notAtHomeCount}</Text>
                    <TouchableOpacity onPress={handleIncrementNotAtHome} style={[styles.tallyBtn, { borderColor: currentColors.glassBorder }]}>
                      <Plus size={18} color={currentColors.textPrimary} />
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity onPress={handleResetNotAtHome} style={[styles.tallyResetBtn, { borderColor: currentColors.glassBorder }]}>
                    <RotateCcw size={16} color={currentColors.textSecondary} />
                  </TouchableOpacity>
                </View>
                <Text style={[styles.tallyDesc, { color: currentColors.textSecondary }]}>
                  Use this clipboard counter to tally addresses where people were not home today.
                </Text>
              </GlassCard>

              {isAddingNew && (
                <GlassCard style={styles.formCard}>
                  <Text style={[styles.formTitle, { color: currentColors.textPrimary }]}>Add New Contact</Text>
                  <GlassInput placeholder="Resident Name" value={newName} onChangeText={setNewName} style={styles.field} />
                  <GlassInput placeholder="Address / Apartment" value={newAddress} onChangeText={setNewAddress} style={styles.field} />
                  <GlassInput placeholder="Initial Discussion Topic" value={firstTopic} onChangeText={setFirstTopic} style={styles.field} />
                  <GlassInput placeholder="Next topic to discuss" value={nextTopic} onChangeText={setNextTopic} style={styles.field} />
                  <View style={switchStyles.switchRow}>
                    <Text style={[switchStyles.switchLabel, { color: currentColors.textSecondary }]}>Is Active Bible Study?</Text>
                    <TouchableOpacity
                      onPress={() => setIsStudy(!isStudy)}
                      style={[
                        switchStyles.checkbox,
                        {
                          borderColor: currentColors.glassBorder,
                          backgroundColor: isStudy ? currentColors.accentCyan : 'transparent',
                        },
                      ]}
                    >
                      {isStudy && <Check size={14} color="#FFF" />}
                    </TouchableOpacity>
                  </View>
                  <View style={styles.gpsRow}>
                    <TouchableOpacity onPress={fetchCurrentLocation} style={[styles.gpsBtn, { borderColor: currentColors.glassBorder }]} disabled={gpsLoading}>
                      <Compass size={18} color={currentColors.accentCyan} />
                      <Text style={{ color: currentColors.textPrimary, marginLeft: 8 }}>
                        {newCoords.lat ? 'GPS Attached' : 'Capture GPS Coordinates'}
                      </Text>
                    </TouchableOpacity>
                    {gpsLoading && <ActivityIndicator size="small" color={currentColors.accentCyan} />}
                  </View>
                  {newCoords.lat == null ? (
                    <Text style={{ color: currentColors.textSecondary, fontSize: 12 }}>
                      GPS is optional. Capture it, or type coordinates if location permission is denied.
                    </Text>
                  ) : (
                    <Text style={{ color: currentColors.accentCyan, fontSize: 12 }}>
                      {newCoords.lat.toFixed(5)}, {newCoords.lng?.toFixed(5)}
                    </Text>
                  )}
                  <GlassInput placeholder="Latitude (optional)" value={manualLat} onChangeText={setManualLat} style={styles.field} keyboardType="decimal-pad" />
                  <GlassInput placeholder="Longitude (optional)" value={manualLng} onChangeText={setManualLng} style={styles.field} keyboardType="decimal-pad" />
                  <View style={styles.formActions}>
                    <GlassButton title="Cancel" onPress={() => setIsAddingNew(false)} variant="secondary" style={styles.actionBtn} />
                    <GlassButton title="Save Contact" onPress={handleCreateRV} variant="accent" style={styles.actionBtn} />
                  </View>
                </GlassCard>
              )}

              {showMapView && (
                <GlassCard style={styles.mapCard}>
                  <Text style={[styles.mapHeading, { color: currentColors.textPrimary }]}>Return Visit Map</Text>
                  <ContactMap visits={filteredRVs} onSelect={setSelectedRV} />
                  <Text style={[styles.mapHintText, { color: currentColors.textSecondary }]}>
                    Pins use stored GPS. Amber marks due or never-visited contacts. Tap a pin to open the contact.
                  </Text>
                </GlassCard>
              )}

              <View style={[styles.searchWrapper, { backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.03)', borderColor: currentColors.glassBorder }]}>
                <Search size={18} color={currentColors.textSecondary} style={styles.searchIcon} />
                <GlassInput
                  placeholder="Search return visits by name/address..."
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  style={styles.searchInput}
                  containerStyle={styles.searchFieldContainer}
                />
              </View>

              <View style={styles.chipRow}>
                {([
                  ['due', 'Due first'],
                  ['last-visited', 'Last visited'],
                  ['name', 'Name'],
                ] as [SortMode, string][]).map(([mode, label]) => (
                  <TouchableOpacity
                    key={mode}
                    onPress={() => setSortMode(mode)}
                    style={[
                      styles.chip,
                      {
                        borderColor: currentColors.glassBorder,
                        backgroundColor: sortMode === mode ? currentColors.accentCyan : 'transparent',
                      },
                    ]}
                  >
                    <Text style={{ color: sortMode === mode ? '#FFF' : currentColors.textPrimary, fontSize: 12 }}>{label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {selectedRV && (
                <GlassCard style={styles.detailCard}>
                  <View style={styles.detailHeader}>
                    <View style={{ flex: 1, marginRight: 12 }}>
                      <Text style={[styles.detailName, { color: currentColors.textPrimary }]}>{selectedRV.name}</Text>
                      <Text style={[styles.detailAddress, { color: currentColors.textSecondary }]}>{selectedRV.address}</Text>
                    </View>
                    <TouchableOpacity onPress={() => setSelectedRV(null)}>
                      <Text style={{ color: currentColors.accentPurple, fontWeight: '600' }}>Close</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.studyRow}>
                    <Text style={[styles.studyText, { color: currentColors.textSecondary }]}>
                      Status: {selectedRV.isBibleStudy ? 'Bible Study' : 'Return Visit'}
                    </Text>
                    <TouchableOpacity
                      onPress={async () => {
                        await updateReturnVisit(selectedRV.id, { isBibleStudy: !selectedRV.isBibleStudy });
                        refreshSelected(selectedRV.id);
                      }}
                      style={[styles.toggleStudyBtn, { borderColor: currentColors.glassBorder }]}
                    >
                      <Text style={{ color: currentColors.accentCyan, fontSize: 13 }}>Toggle Study</Text>
                    </TouchableOpacity>
                  </View>

                  {selectedRV.isBibleStudy ? (
                    <TouchableOpacity
                      onPress={async () => {
                        await toggleStudyMonth(selectedRV.id, monthKey);
                        refreshSelected(selectedRV.id);
                      }}
                      style={[styles.toggleStudyBtn, { borderColor: currentColors.glassBorder, marginBottom: 12, alignSelf: 'flex-start' }]}
                    >
                      <Text style={{ color: currentColors.accentCyan, fontSize: 13 }}>
                        {(selectedRV.studiedMonths ?? []).includes(monthKey) ? 'Studied this month' : 'Mark studied this month'}
                      </Text>
                    </TouchableOpacity>
                  ) : null}

                  <Text style={{ color: currentColors.textSecondary, marginBottom: 8 }}>
                    Next topic: {selectedRV.nextTopicToDiscuss?.join(', ') || 'None set'}
                  </Text>
                  <GlassInput
                    placeholder="Update next topic"
                    value={nextTopicDraft}
                    onChangeText={setNextTopicDraft}
                    style={{ marginBottom: 8 }}
                  />
                  <GlassButton
                    title="Save next topic"
                    variant="secondary"
                    onPress={async () => {
                      await updateReturnVisit(selectedRV.id, {
                        nextTopicToDiscuss: nextTopicDraft.trim() ? [nextTopicDraft.trim()] : [],
                      });
                      refreshSelected(selectedRV.id);
                    }}
                  />

                  <TouchableOpacity
                    onPress={() => handleLaunchNavigation(selectedRV)}
                    style={[styles.navigationLauncherBtn, { backgroundColor: currentColors.accentCyan }]}
                  >
                    <Navigation size={18} color="#FFF" />
                    <Text style={styles.navLauncherText}>Get Maps Directions</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => handleShareContact(selectedRV)}
                    style={[styles.scheduleAlertBtn, { borderColor: currentColors.glassBorder, marginBottom: 16 }]}
                  >
                    <Share2 size={15} color={currentColors.textPrimary} style={{ marginRight: 6 }} />
                    <Text style={{ color: currentColors.textPrimary, fontSize: 13, fontWeight: '600' }}>Share contact</Text>
                  </TouchableOpacity>

                  <View style={styles.notificationSchedulingBlock}>
                    <View style={styles.schedulerHeader}>
                      <Bell size={16} color={currentColors.accentCyan} />
                      <Text style={[styles.schedulerTitle, { color: currentColors.textPrimary }]}>Schedule Return Visit Alert</Text>
                    </View>
                    {selectedRV.scheduledDate ? (
                      <Text style={[styles.activeScheduleText, { color: currentColors.accentPurple }]}>
                        Scheduled for: {selectedRV.scheduledDate}
                      </Text>
                    ) : (
                      <Text style={[styles.activeScheduleText, { color: currentColors.textSecondary }]}>
                        No active push notification reminder scheduled.
                      </Text>
                    )}
                    <View style={styles.scheduleControls}>
                      <Text style={[styles.scheduleOffsetLabel, { color: currentColors.textSecondary }]}>Interval Days:</Text>
                      <View style={styles.offsetControls}>
                        <TouchableOpacity onPress={() => setScheduleDaysOffset(Math.max(1, scheduleDaysOffset - 1))} style={[styles.offsetBtn, { borderColor: currentColors.glassBorder }]}>
                          <Minus size={14} color={currentColors.textPrimary} />
                        </TouchableOpacity>
                        <Text style={[styles.offsetValText, { color: currentColors.textPrimary }]}>
                          {scheduleDaysOffset}d ({Math.round(scheduleDaysOffset / 7)}w)
                        </Text>
                        <TouchableOpacity onPress={() => setScheduleDaysOffset(scheduleDaysOffset + 1)} style={[styles.offsetBtn, { borderColor: currentColors.glassBorder }]}>
                          <Plus size={14} color={currentColors.textPrimary} />
                        </TouchableOpacity>
                      </View>
                    </View>
                    <View style={styles.scheduleControls}>
                      <Text style={[styles.scheduleOffsetLabel, { color: currentColors.textSecondary }]}>Start Hour:</Text>
                      <View style={styles.offsetControls}>
                        <TouchableOpacity onPress={() => setScheduleHour(Math.max(6, scheduleHour - 1))} style={[styles.offsetBtn, { borderColor: currentColors.glassBorder }]}>
                          <Minus size={14} color={currentColors.textPrimary} />
                        </TouchableOpacity>
                        <Text style={[styles.offsetValText, { color: currentColors.textPrimary }]}>
                          {scheduleHour}:00 {scheduleHour >= 12 ? 'PM' : 'AM'}
                        </Text>
                        <TouchableOpacity onPress={() => setScheduleHour(Math.min(21, scheduleHour + 1))} style={[styles.offsetBtn, { borderColor: currentColors.glassBorder }]}>
                          <Plus size={14} color={currentColors.textPrimary} />
                        </TouchableOpacity>
                      </View>
                    </View>
                    {Platform.OS !== 'web' && (
                      <View style={switchStyles.switchRow}>
                        <Text style={[switchStyles.switchLabel, { color: currentColors.textSecondary }]}>Add to Phone Native Calendar</Text>
                        <TouchableOpacity
                          onPress={() => setAddToPhoneCalendar(!addToPhoneCalendar)}
                          style={[
                            switchStyles.checkbox,
                            {
                              borderColor: currentColors.glassBorder,
                              backgroundColor: addToPhoneCalendar ? currentColors.accentCyan : 'transparent',
                            },
                          ]}
                        >
                          {addToPhoneCalendar && <Check size={14} color="#FFF" />}
                        </TouchableOpacity>
                      </View>
                    )}
                    {isSchedulingNotification ? (
                      <ActivityIndicator size="small" color={currentColors.accentCyan} style={{ marginVertical: 10 }} />
                    ) : (
                      <TouchableOpacity onPress={handleScheduleReminder} style={[styles.scheduleAlertBtn, { borderColor: currentColors.glassBorder }]}>
                        <CalendarIcon size={15} color={currentColors.textPrimary} style={{ marginRight: 6 }} />
                        <Text style={{ color: currentColors.textPrimary, fontSize: 13, fontWeight: '600' }}>
                          {selectedRV.scheduledDate ? 'Update Scheduled Alert' : 'Schedule Push Alert'}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  <View style={styles.historySection}>
                    <View style={styles.historyHeadingRow}>
                      <Text style={[styles.sectionHeading, { color: currentColors.textPrimary }]}>Visit Logs</Text>
                      <TouchableOpacity onPress={() => setIsAddingHistory(!isAddingHistory)} style={[styles.logVisitBtn, { backgroundColor: currentColors.accentPurple }]}>
                        <Plus size={16} color="#FFF" />
                        <Text style={{ color: '#FFF', marginLeft: 4, fontSize: 13, fontWeight: '600' }}>Log Visit</Text>
                      </TouchableOpacity>
                    </View>

                    {isAddingHistory && (
                      <View style={styles.addHistoryForm}>
                        <GlassInput
                          placeholder="Discussion notes / scriptures discussed"
                          value={historyNotes}
                          onChangeText={setHistoryNotes}
                          style={styles.historyField}
                          multiline
                        />
                        <GlassInput
                          placeholder="Placements made (comma-separated Watchtowers, brochures)"
                          value={historyPlaced}
                          onChangeText={setHistoryPlaced}
                          style={styles.historyField}
                        />
                        <GlassInput
                          placeholder="Next topic after this visit"
                          value={nextTopicDraft}
                          onChangeText={setNextTopicDraft}
                          style={styles.historyField}
                        />
                        <View style={styles.formActions}>
                          <GlassButton title="Cancel" onPress={() => setIsAddingHistory(false)} variant="secondary" style={styles.actionBtnSmall} />
                          <GlassButton title="Save Visit" onPress={submitVisitHistory} variant="accent" style={styles.actionBtnSmall} />
                        </View>
                      </View>
                    )}

                    {selectedRV.history.length === 0 ? (
                      <Text style={[styles.emptyHistory, { color: currentColors.textSecondary }]}>No visit history logs recorded yet.</Text>
                    ) : (
                      selectedRV.history
                        .slice()
                        .reverse()
                        .map((item) => (
                          <View key={item.id} style={[styles.historyItem, { borderBottomColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)' }]}>
                            <Text style={[styles.itemDate, { color: currentColors.accentCyan }]}>{item.date}</Text>
                            <Text style={[styles.itemNotes, { color: currentColors.textPrimary }]}>"{item.notes}"</Text>
                            {item.placed.length > 0 && (
                              <Text style={[styles.itemPlaced, { color: currentColors.textSecondary }]}>Placed: {item.placed.join(', ')}</Text>
                            )}
                          </View>
                        ))
                    )}
                  </View>

                  <TouchableOpacity
                    onPress={() =>
                      confirmAction('Delete Contact', 'Permanently delete this return visit?', async () => {
                        await deleteReturnVisit(selectedRV.id);
                        setSelectedRV(null);
                      }, 'Delete')
                    }
                    style={styles.deleteContactBtn}
                  >
                    <Text style={{ color: '#EF4444', textAlign: 'center', fontSize: 14 }}>Delete Contact</Text>
                  </TouchableOpacity>
                </GlassCard>
              )}

              <View style={styles.rvList}>
                {filteredRVs.length === 0 ? (
                  <Text style={[styles.emptyList, { color: currentColors.textSecondary }]}>
                    {searchQuery ? 'No return visits match your search query.' : 'No return visits recorded yet. Start adding!'}
                  </Text>
                ) : (
                  filteredRVs.map((rv) => {
                    const days = daysSinceVisit(rv);
                    return (
                      <TouchableOpacity key={rv.id} onPress={() => setSelectedRV(rv)}>
                        <GlassCard style={styles.contactCard}>
                          <View style={styles.cardMain}>
                            <Users size={22} color={rv.isBibleStudy ? currentColors.accentPurple : currentColors.accentCyan} />
                            <View style={styles.cardInfo}>
                              <Text style={[styles.contactName, { color: currentColors.textPrimary }]}>{rv.name}</Text>
                              <Text style={[styles.contactAddress, { color: currentColors.textSecondary }]} numberOfLines={1}>
                                {rv.address}
                              </Text>
                              <Text style={{ color: currentColors.textSecondary, fontSize: 11, marginTop: 2 }}>
                                {isDueVisit(rv) ? 'Due · ' : ''}
                                {days == null ? 'Never visited' : `${days}d since last visit`}
                                {rv.nextTopicToDiscuss?.length ? ` · Next: ${rv.nextTopicToDiscuss.join(', ')}` : ''}
                              </Text>
                            </View>
                          </View>
                          <View style={styles.cardBadge}>
                            <Text style={[styles.badgeText, { color: rv.isBibleStudy ? currentColors.accentPurple : currentColors.textSecondary }]}>
                              {rv.isBibleStudy ? 'Bible Study' : 'Visit'}
                            </Text>
                          </View>
                        </GlassCard>
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>
            </>
          )}
        </ScrollView>
      </AppLockGate>
    </FluidBackground>
  );
}

const switchStyles = StyleSheet.create({
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 6, paddingHorizontal: 4 },
  switchLabel: { fontSize: 14, fontWeight: '600', flex: 1 },
  checkbox: { width: 24, height: 24, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});

const styles = StyleSheet.create({
  container: { paddingHorizontal: 20, paddingTop: Platform.OS === 'android' ? 44 : 20, paddingBottom: 40 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, marginTop: 8 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 24, fontWeight: '800' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  chip: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  notAtHomeCard: { marginBottom: 20, padding: 16 },
  notAtHomeHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  notAtHomeTitleText: { fontSize: 14, fontWeight: '700', marginLeft: 8 },
  notAtHomeBody: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 8 },
  tallyControls: {
    flexDirection: 'row', alignItems: 'center', borderRadius: 12, borderWidth: 0.5,
    borderColor: 'rgba(255,255,255,0.06)', backgroundColor: 'rgba(255,255,255,0.01)',
  },
  tallyBtn: { padding: 12, alignItems: 'center', justifyContent: 'center' },
  tallyValueText: { fontSize: 20, fontWeight: '800', paddingHorizontal: 16 },
  tallyResetBtn: { padding: 12, borderRadius: 12, borderWidth: 0.5, backgroundColor: 'rgba(255,255,255,0.01)' },
  tallyDesc: { fontSize: 11, lineHeight: 15, marginTop: 4 },
  mapToggleBtn: {
    width: 44, height: 44, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.01)',
  },
  addBtn: {
    width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.25, shadowRadius: 10, elevation: 4,
  },
  formCard: { marginBottom: 20 },
  formTitle: { fontSize: 18, fontWeight: '700', marginBottom: 16 },
  field: { marginBottom: 12 },
  gpsRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 12 },
  gpsBtn: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.01)',
  },
  formActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  actionBtn: { width: '48%' },
  actionBtnSmall: { width: '48%', paddingVertical: 10 },
  mapCard: { marginBottom: 20, padding: 16 },
  mapHeading: { fontSize: 16, fontWeight: '700', marginBottom: 12 },
  mapHintText: { fontSize: 11, marginTop: 10, textAlign: 'center' },
  notificationSchedulingBlock: {
    borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)', backgroundColor: 'rgba(255,255,255,0.01)',
    padding: 14, marginBottom: 20, marginTop: 12,
  },
  schedulerHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  schedulerTitle: { fontSize: 13, fontWeight: '700', marginLeft: 6 },
  activeScheduleText: { fontSize: 12, marginVertical: 4, fontWeight: '600' },
  scheduleControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 8 },
  scheduleOffsetLabel: { fontSize: 13 },
  offsetControls: {
    flexDirection: 'row', alignItems: 'center', borderRadius: 10, borderWidth: 0.5,
    borderColor: 'rgba(255,255,255,0.06)', backgroundColor: 'rgba(255,255,255,0.01)',
  },
  offsetBtn: { padding: 8 },
  offsetValText: { fontSize: 13, fontWeight: '700', paddingHorizontal: 12 },
  scheduleAlertBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: 12, borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.02)', marginTop: 6,
  },
  searchWrapper: { flexDirection: 'row', alignItems: 'center', borderRadius: 16, borderWidth: 1, marginBottom: 12, paddingHorizontal: 12 },
  searchIcon: { marginRight: 6 },
  searchInput: { borderWidth: 0, backgroundColor: 'transparent', paddingVertical: 10, fontSize: 14 },
  searchFieldContainer: { flex: 1 },
  rvList: { marginTop: 8 },
  emptyList: { textAlign: 'center', paddingVertical: 40, fontSize: 14 },
  contactCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, padding: 16 },
  cardMain: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  cardInfo: { marginLeft: 12, flex: 1 },
  contactName: { fontSize: 16, fontWeight: '700' },
  contactAddress: { fontSize: 13, marginTop: 2 },
  cardBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.02)' },
  badgeText: { fontSize: 12, fontWeight: '600' },
  detailCard: { marginBottom: 20, padding: 22 },
  detailHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)', paddingBottom: 16, marginBottom: 14,
  },
  detailName: { fontSize: 20, fontWeight: '800' },
  detailAddress: { fontSize: 13, marginTop: 4 },
  studyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  studyText: { fontSize: 14, fontWeight: '600' },
  toggleStudyBtn: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, backgroundColor: 'rgba(255,255,255,0.01)' },
  navigationLauncherBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 16, marginBottom: 12, marginTop: 12 },
  navLauncherText: { color: '#FFF', fontSize: 15, fontWeight: '700', marginLeft: 8 },
  historySection: { marginTop: 8 },
  historyHeadingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  sectionHeading: { fontSize: 16, fontWeight: '700' },
  logVisitBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 10 },
  addHistoryForm: {
    marginBottom: 16, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)',
    backgroundColor: 'rgba(255,255,255,0.01)',
  },
  historyField: { marginBottom: 10, fontSize: 14, paddingVertical: 10 },
  emptyHistory: { fontSize: 13, textAlign: 'center', paddingVertical: 16 },
  historyItem: { paddingVertical: 12, borderBottomWidth: 1 },
  itemDate: { fontSize: 12, fontWeight: '700' },
  itemNotes: { fontSize: 14, lineHeight: 20 },
  itemPlaced: { fontSize: 12, marginTop: 6, fontWeight: '500' },
  deleteContactBtn: { marginTop: 24, paddingTop: 16, borderTopWidth: 1, borderTopColor: 'rgba(239,68,68,0.15)' },
});
