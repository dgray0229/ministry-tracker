import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform } from 'react-native';
import { TrendingUp, Share2, Download, Goal, BookOpen, Clock, Check } from 'lucide-react-native';
import { useDataStore } from '../store/useDataStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { FluidBackground } from '../components/FluidBackground';
import { GlassCard } from '../components/GlassCard';
import { GlassButton } from '../components/GlassButton';
import { GlassInput } from '../components/GlassInput';
import { MonthChart } from '../components/MonthChart';
import { COLORS } from '../theme';
import { showAlert } from '../lib/alerts';
import { shareText } from '../lib/share';
import { exportBackupFile, parseBackupPayload, pickBackupJson } from '../lib/backup';
import {
  buildMonthlyReportText,
  cappedCreditHours,
  currentMonthKey,
  isPioneerRole,
  lastTwelveMonthKeys,
  leftoverMinutesFromHours,
  monthLabel,
  monthsRemainingInServiceYear,
  pioneerCountedHours,
  preachingHours,
  previousMonthKey,
  serviceYearForDate,
  sharedInMinistryForMonth,
  studiesThisMonth,
  todayISO,
} from '../lib/ministry';
import { cancelMonthEndReminder, syncMonthEndReminder } from '../lib/reminders';

export default function ReportsScreen() {
  const { theme, role, monthlyGoalHours, leftoverMinutes, submittedMonths, setMonthSubmitted, restoreSettings, monthEndReminderEnabled } =
    useSettingsStore();
  const { logs, returnVisits, territories, monthReports, restoreBackup, setMonthReport } = useDataStore();

  const isDark = theme === 'dark';
  const currentColors = isDark ? COLORS.dark : COLORS.light;
  const pioneer = isPioneerRole(role);

  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey());
  const [importJsonString, setImportJsonString] = useState('');
  const [showBackupPanel, setShowBackupPanel] = useState(false);
  const [remarks, setRemarks] = useState(monthReports[currentMonthKey()]?.remarks ?? '');

  const activeServiceYear = serviceYearForDate(todayISO());
  const serviceYearLogs = logs.filter((log) => serviceYearForDate(log.date) === activeServiceYear);
  const yearHours = pioneerCountedHours(serviceYearLogs);
  const yearlyGoalHours = role === 'regular-pioneer' ? 600 : monthlyGoalHours * 12;
  const remainingYearlyHours = Math.max(0, yearlyGoalHours - yearHours);
  const monthsRemaining = monthsRemainingInServiceYear();
  const targetMonthlyHours = remainingYearlyHours / monthsRemaining;
  const monthsWithLogs = Array.from(new Set(serviceYearLogs.map((log) => log.date.slice(0, 7))));
  const averageMonthlyHours = monthsWithLogs.length > 0 ? yearHours / monthsWithLogs.length : 0;

  const monthLogs = logs.filter((log) => log.date.startsWith(selectedMonth));
  const monthHours = preachingHours(monthLogs);
  const monthCredit = cappedCreditHours(monthLogs);
  const studies = studiesThisMonth(returnVisits, selectedMonth);
  const shared = sharedInMinistryForMonth(monthLogs, selectedMonth, monthReports[selectedMonth]?.sharedInMinistry);
  const submitted = submittedMonths.includes(selectedMonth) || Boolean(monthReports[selectedMonth]?.submitted);

  const chartValues = useMemo(
    () =>
      lastTwelveMonthKeys().map((month) => ({
        month,
        hours: pioneerCountedHours(logs.filter((log) => log.date.startsWith(month))),
        studies: studiesThisMonth(returnVisits, month),
      })),
    [logs, returnVisits]
  );

  const handleShareReport = async () => {
    if (!/^\d{4}-\d{2}$/.test(selectedMonth)) {
      showAlert('Invalid month', 'Use YYYY-MM for the report month.');
      return;
    }
    await setMonthReport(selectedMonth, { remarks, sharedInMinistry: shared });
    const reportMessage = buildMonthlyReportText({
      monthKey: selectedMonth,
      role,
      logs,
      returnVisits,
      sharedInMinistry: shared,
      remarks,
      leftoverMinutes: selectedMonth === currentMonthKey() ? leftoverMinutes : leftoverMinutesFromHours(monthHours),
    });
    await shareText(`Ministry Report - ${monthLabel(selectedMonth)}`, reportMessage);
  };

  const handleToggleSubmitted = async () => {
    const next = !submitted;
    await setMonthSubmitted(selectedMonth, next);
    await setMonthReport(selectedMonth, { submitted: next, sharedInMinistry: shared, remarks });
    if (next && selectedMonth === previousMonthKey()) {
      await cancelMonthEndReminder();
    } else if (!next && monthEndReminderEnabled) {
      await syncMonthEndReminder(useSettingsStore.getState().submittedMonths);
    }
    showAlert(next ? 'Marked submitted' : 'Marked not submitted', `${monthLabel(selectedMonth)} report status updated.`);
  };

  const backupPayload = () =>
    JSON.stringify(
      {
        logs,
        returnVisits,
        territories,
        monthReports,
        leftoverMinutes,
        submittedMonths,
        role,
      },
      null,
      2
    );

  const handleExportData = async (format: 'csv' | 'json') => {
    let contentString = '';
    let filename = `mytime_backup_${activeServiceYear}`;
    if (format === 'json') {
      contentString = backupPayload();
      filename += '.json';
    } else {
      const headers = ['ID', 'Date', 'Hours', 'Placements', 'Videos', 'Notes', 'Category'];
      const rows = logs.map((log) => [
        log.id,
        log.date,
        log.hours,
        `"${(log.placements || '').replace(/"/g, '""')}"`,
        log.videos,
        `"${(log.notes || '').replace(/"/g, '""')}"`,
        log.category,
      ]);
      contentString = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
      filename += '.csv';
    }

    try {
      await exportBackupFile(filename, contentString, format === 'json' ? 'application/json' : 'text/csv');
      showAlert('Success', `${format.toUpperCase()} backup is ready.`);
    } catch (e) {
      console.error(e);
      showAlert('Backup Failed', 'Failed to generate export file.');
    }
  };

  const applyRestore = async (raw: string) => {
    const parsed = parseBackupPayload(raw);
    await restoreBackup(parsed);
    if (typeof parsed.leftoverMinutes === 'number' || Array.isArray((parsed as any).submittedMonths) || (parsed as any).role) {
      await restoreSettings({
        leftoverMinutes: parsed.leftoverMinutes,
        submittedMonths: (parsed as any).submittedMonths,
        role: (parsed as any).role,
      });
    }
    showAlert(
      'Restore Success',
      `Restored ${parsed.logs.length} service logs and ${parsed.returnVisits.length} return visits.`
    );
    setImportJsonString('');
    setShowBackupPanel(false);
  };

  const handleImportData = async () => {
    if (!importJsonString) {
      showAlert('Required', 'Please paste a valid JSON backup string.');
      return;
    }
    try {
      await applyRestore(importJsonString);
    } catch (e: any) {
      console.error(e);
      showAlert('Import Failed', e?.message || 'Invalid JSON syntax. Ensure the backup code is copied correctly.');
    }
  };

  const handleImportFile = async () => {
    try {
      const raw = await pickBackupJson();
      if (!raw) return;
      await applyRestore(raw);
    } catch (e: any) {
      console.error(e);
      showAlert('Import Failed', e?.message || 'Unable to read that backup file.');
    }
  };

  return (
    <FluidBackground>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.headerRow}>
          <Text style={[styles.title, { color: currentColors.textPrimary }]}>Service Reports</Text>
          <TouchableOpacity onPress={() => setShowBackupPanel(!showBackupPanel)} style={[styles.backupBtn, { borderColor: currentColors.glassBorder }]}>
            <Download size={18} color={currentColors.accentCyan} />
          </TouchableOpacity>
        </View>

        {showBackupPanel && (
          <GlassCard style={styles.backupCard}>
            <Text style={[styles.backupTitle, { color: currentColors.textPrimary }]}>Data Backups & Exports</Text>
            <View style={styles.exportOptions}>
              <TouchableOpacity onPress={() => handleExportData('json')} style={[styles.exportBtn, { borderColor: currentColors.glassBorder }]}>
                <Download size={16} color={currentColors.textPrimary} style={{ marginRight: 6 }} />
                <Text style={{ color: currentColors.textPrimary, fontSize: 13, fontWeight: '600' }}>Export JSON</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleExportData('csv')} style={[styles.exportBtn, { borderColor: currentColors.glassBorder }]}>
                <Download size={16} color={currentColors.textPrimary} style={{ marginRight: 6 }} />
                <Text style={{ color: currentColors.textPrimary, fontSize: 13, fontWeight: '600' }}>Export CSV</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.importSection}>
              <Text style={[styles.importHeading, { color: currentColors.textSecondary }]}>Import JSON Backup</Text>
              <GlassButton title="Restore from file" onPress={handleImportFile} variant="secondary" style={{ marginBottom: 10 }} />
              <GlassInput
                placeholder="Paste backup JSON string here..."
                value={importJsonString}
                onChangeText={setImportJsonString}
                multiline
                style={styles.importInput}
              />
              <GlassButton title="Restore Backup" onPress={handleImportData} variant="accent" style={styles.restoreBtn} />
            </View>
          </GlassCard>
        )}

        <GlassCard style={styles.yearStatsCard}>
          <View style={styles.yearHeader}>
            <TrendingUp size={20} color={currentColors.accentCyan} />
            <Text style={[styles.yearStatsTitle, { color: currentColors.textPrimary }]}>JW Service Year {activeServiceYear}</Text>
          </View>
          <View style={styles.yearMetricsRow}>
            <View style={styles.yearMetricItem}>
              <Clock size={20} color={currentColors.accentCyan} />
              <Text style={[styles.yearMetricVal, { color: currentColors.textPrimary }]}>{yearHours.toFixed(1)}h</Text>
              <Text style={[styles.yearMetricLabel, { color: currentColors.textSecondary }]}>
                {pioneer ? 'Hours + credit' : 'Hours noted'}
              </Text>
            </View>
            <View style={styles.yearMetricItem}>
              <BookOpen size={20} color={currentColors.accentCyan} />
              <Text style={[styles.yearMetricVal, { color: currentColors.textPrimary }]}>
                {studiesThisMonth(returnVisits, currentMonthKey())}
              </Text>
              <Text style={[styles.yearMetricLabel, { color: currentColors.textSecondary }]}>Studies this month</Text>
            </View>
          </View>

          {pioneer ? (
            <View style={styles.quotaBlock}>
              <Text style={[styles.quotaHeading, { color: currentColors.textPrimary }]}>Yearly Hour Progress</Text>
              <View style={[styles.progressBarBg, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)' }]}>
                <View
                  style={[
                    styles.progressBarFill,
                    {
                      width: `${Math.min((yearHours / Math.max(yearlyGoalHours, 1)) * 100, 100)}%`,
                      backgroundColor: currentColors.accentPurple,
                    },
                  ]}
                />
              </View>
              <View style={styles.quotaDetails}>
                <Text style={[styles.quotaText, { color: currentColors.textSecondary }]}>Goal: {yearlyGoalHours}h</Text>
                <Text style={[styles.quotaText, { color: currentColors.accentCyan }]}>{remainingYearlyHours.toFixed(1)}h remaining</Text>
              </View>
            </View>
          ) : (
            <Text style={{ color: currentColors.textSecondary, fontSize: 12 }}>
              Publishers report shared-in-ministry and Bible studies. Hour totals stay as private notes.
            </Text>
          )}
        </GlassCard>

        {pioneer ? (
          <GlassCard style={styles.forecastCard}>
            <View style={styles.forecastHeader}>
              <Goal size={20} color={currentColors.accentPurple} />
              <Text style={[styles.forecastTitle, { color: currentColors.textPrimary }]}>Pioneer Hour Estimator</Text>
            </View>
            <View style={styles.forecastMetricsGrid}>
              <View style={[styles.forecastMetric, { borderColor: currentColors.glassBorder }]}>
                <Text style={[styles.forecastVal, { color: currentColors.textPrimary }]}>{averageMonthlyHours.toFixed(1)}h</Text>
                <Text style={[styles.forecastLabel, { color: currentColors.textSecondary }]}>Monthly Average</Text>
              </View>
              <View style={[styles.forecastMetric, { borderColor: currentColors.glassBorder }]}>
                <Text style={[styles.forecastVal, { color: currentColors.accentCyan }]}>{targetMonthlyHours.toFixed(1)}h</Text>
                <Text style={[styles.forecastLabel, { color: currentColors.textSecondary }]}>Target per Month</Text>
              </View>
            </View>
            <Text style={[styles.forecastHint, { color: currentColors.textSecondary }]}>
              Mapped across {monthsRemaining} remaining months in the service year.
            </Text>
          </GlassCard>
        ) : null}

        <GlassCard style={styles.shareCard}>
          <Text style={[styles.shareCardTitle, { color: currentColors.textPrimary }]}>Month history</Text>
          <MonthChart values={chartValues} pioneer={pioneer} />
          <View style={{ marginTop: 16 }}>
            {chartValues
              .slice()
              .reverse()
              .map((item) => (
                <TouchableOpacity key={item.month} onPress={() => setSelectedMonth(item.month)} style={styles.historyRow}>
                  <Text style={{ color: currentColors.textPrimary, fontWeight: '600' }}>{monthLabel(item.month)}</Text>
                  <Text style={{ color: currentColors.textSecondary, fontSize: 12 }}>
                    {pioneer ? `${item.hours.toFixed(1)}h` : `${item.studies} studies`}
                    {submittedMonths.includes(item.month) ? ' · submitted' : ''}
                  </Text>
                </TouchableOpacity>
              ))}
          </View>
        </GlassCard>

        <GlassCard style={styles.shareCard}>
          <Text style={[styles.shareCardTitle, { color: currentColors.textPrimary }]}>Submit Monthly Report</Text>
          <Text style={[styles.shareCardDesc, { color: currentColors.textSecondary }]}>
            Current report fields: shared in ministry and Bible studies. Pioneers also include hours, credit, and remarks.
          </Text>
          <GlassInput placeholder="Select Month (YYYY-MM)" value={selectedMonth} onChangeText={setSelectedMonth} style={styles.monthInput} />

          <View style={styles.previewBox}>
            <Text style={{ color: currentColors.textPrimary }}>Shared in ministry: {shared ? 'Yes' : 'No'}</Text>
            <Text style={{ color: currentColors.textPrimary }}>Bible studies: {studies}</Text>
            {pioneer ? (
              <>
                <Text style={{ color: currentColors.textPrimary }}>Hours: {monthHours.toFixed(2)}</Text>
                <Text style={{ color: currentColors.textPrimary }}>Credit: {monthCredit.toFixed(2)}</Text>
              </>
            ) : null}
          </View>

          <TouchableOpacity
            onPress={() => setMonthReport(selectedMonth, { sharedInMinistry: !shared })}
            style={[styles.checkRow, { borderColor: currentColors.glassBorder }]}
          >
            <View
              style={[
                styles.checkBox,
                { borderColor: currentColors.glassBorder, backgroundColor: shared ? currentColors.accentCyan : 'transparent' },
              ]}
            >
              {shared ? <Check size={14} color="#FFF" /> : null}
            </View>
            <Text style={{ color: currentColors.textPrimary }}>Shared in ministry this month</Text>
          </TouchableOpacity>

          {pioneer ? (
            <GlassInput
              placeholder="Remarks for the secretary"
              value={remarks}
              onChangeText={setRemarks}
              style={{ marginBottom: 12 }}
            />
          ) : null}

          <TouchableOpacity onPress={handleShareReport} style={[styles.shareBtn, { backgroundColor: currentColors.accentPurple }]}>
            <Share2 size={18} color="#FFF" style={{ marginRight: 8 }} />
            <Text style={styles.shareBtnText}>Share Monthly Report</Text>
          </TouchableOpacity>

          <GlassButton
            title={submitted ? 'Mark report not submitted' : 'Mark report submitted'}
            onPress={handleToggleSubmitted}
            variant="secondary"
            style={{ marginTop: 10 }}
          />
        </GlassCard>
      </ScrollView>
    </FluidBackground>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 20, paddingTop: Platform.OS === 'android' ? 44 : 20, paddingBottom: 40 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, marginTop: 8 },
  title: { fontSize: 24, fontWeight: '800' },
  backupBtn: {
    width: 44, height: 44, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.01)',
  },
  backupCard: { marginBottom: 20, padding: 18 },
  backupTitle: { fontSize: 16, fontWeight: '700', marginBottom: 14 },
  exportOptions: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  exportBtn: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.01)', width: '48%', justifyContent: 'center',
  },
  importSection: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)', paddingTop: 14 },
  importHeading: { fontSize: 13, fontWeight: '600', marginBottom: 8 },
  importInput: { height: 80, fontSize: 12, textAlignVertical: 'top' },
  restoreBtn: { marginTop: 10 },
  yearStatsCard: { marginBottom: 20, padding: 20 },
  yearHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  yearStatsTitle: { fontSize: 16, fontWeight: '700', marginLeft: 8 },
  yearMetricsRow: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 20 },
  yearMetricItem: { alignItems: 'center' },
  yearMetricVal: { fontSize: 20, fontWeight: '800', marginTop: 6 },
  yearMetricLabel: { fontSize: 11, marginTop: 2 },
  quotaBlock: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)', paddingTop: 16 },
  quotaHeading: { fontSize: 13, fontWeight: '600', marginBottom: 8 },
  progressBarBg: { height: 8, borderRadius: 4, overflow: 'hidden', marginBottom: 6 },
  progressBarFill: { height: '100%', borderRadius: 4 },
  quotaDetails: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  quotaText: { fontSize: 12, fontWeight: '600' },
  forecastCard: { marginBottom: 20, padding: 18 },
  forecastHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  forecastTitle: { fontSize: 16, fontWeight: '700', marginLeft: 8 },
  forecastMetricsGrid: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  forecastMetric: {
    flex: 1, borderWidth: 1, borderRadius: 14, padding: 12, alignItems: 'center', marginHorizontal: 4,
    backgroundColor: 'rgba(255,255,255,0.01)',
  },
  forecastVal: { fontSize: 18, fontWeight: '800' },
  forecastLabel: { fontSize: 11, marginTop: 4 },
  forecastHint: { fontSize: 11, textAlign: 'center', marginTop: 6 },
  shareCard: { marginBottom: 20, padding: 20 },
  shareCardTitle: { fontSize: 18, fontWeight: '700', marginBottom: 8 },
  shareCardDesc: { fontSize: 13, lineHeight: 18, marginBottom: 16 },
  monthInput: { marginBottom: 14 },
  shareBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 16 },
  shareBtnText: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  previewBox: { marginBottom: 12, gap: 4 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  checkBox: { width: 24, height: 24, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  historyRow: {
    flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
});
