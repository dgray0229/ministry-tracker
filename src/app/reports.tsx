import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Share, 
  Platform,
  Alert
} from 'react-native';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import { 
  BarChart, 
  TrendingUp, 
  Share2, 
  Download, 
  Upload, 
  Sparkles, 
  Goal, 
  BookOpen, 
  Tv, 
  Users,
  Clock
} from 'lucide-react-native';
import { useDataStore, ServiceLog } from '../store/useDataStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { FluidBackground } from '../components/FluidBackground';
import { GlassCard } from '../components/GlassCard';
import { GlassButton } from '../components/GlassButton';
import { GlassInput } from '../components/GlassInput';
import { COLORS } from '../theme';

export default function ReportsScreen() {
  const { theme, role, monthlyGoalHours } = useSettingsStore();
  const { logs, returnVisits } = useDataStore();

  const isDark = theme === 'dark';
  const currentColors = isDark ? COLORS.dark : COLORS.light;

  // Selected Month for Submission Report
  const [selectedMonth, setSelectedMonth] = useState<string>(
    new Date().toISOString().slice(0, 7) // YYYY-MM
  );

  // Backup Import states
  const [importJsonString, setImportJsonString] = useState('');
  const [showBackupPanel, setShowBackupPanel] = useState(false);

  // --- JW SERVICE YEAR CALCULATIONS ---
  // The JW service year begins on September 1st and ends on August 31st of the following year.
  const getJWServiceYear = (dateStr: string): number => {
    const date = new Date(dateStr);
    const month = date.getMonth(); // 0-indexed: 8 is Sept
    const year = date.getFullYear();
    return month >= 8 ? year + 1 : year;
  };

  const activeServiceYear = getJWServiceYear(new Date().toISOString());

  // Filter logs for the active Service Year
  const serviceYearLogs = logs.filter(log => {
    const year = getJWServiceYear(log.date);
    return year === activeServiceYear;
  });

  // Calculate Cumulative Service Year Totals
  const yearHours = serviceYearLogs.reduce((sum, log) => sum + log.hours, 0);
  
  const parsePlacementsCount = (text: string): number => {
    if (!text) return 0;
    const matches = text.match(/\d+/g);
    if (matches) return matches.map(Number).reduce((sum, v) => sum + v, 0);
    return text.trim().split(',').filter(x => x.trim().length > 0).length;
  };
  
  const yearPlacements = serviceYearLogs.reduce((sum, log) => sum + parsePlacementsCount(log.placements), 0);
  const yearVideos = serviceYearLogs.reduce((sum, log) => sum + log.videos, 0);
  
  // Calculate Pioneer Quotas
  // Regular Pioneer yearly target is 600 hours (50 hours per month)
  const yearlyGoalHours = role === 'regular-pioneer' ? 600 : monthlyGoalHours * 12;
  const remainingYearlyHours = Math.max(0, yearlyGoalHours - yearHours);
  
  // Months remaining in the service year (September to August)
  const currentMonth = new Date().getMonth(); // 0-11 (8 = Sept)
  // Compute how many months remain in active service year (August is final month)
  let monthsRemaining = 0;
  if (currentMonth >= 8) {
    monthsRemaining = 12 - (currentMonth - 8); // e.g. Sept (8): 12 months, Oct (9): 11 months
  } else {
    monthsRemaining = 8 - currentMonth; // e.g. May (4): 4 months (May, June, July, Aug)
  }
  monthsRemaining = Math.max(1, monthsRemaining);

  const targetMonthlyHours = remainingYearlyHours / monthsRemaining;
  const averageMonthlyHours = serviceYearLogs.length > 0 
    ? yearHours / Array.from(new Set(serviceYearLogs.map(l => l.date.slice(0, 7)))).length 
    : 0;

  // --- SUBMIT / SHARE REPORT ---
  const handleShareReport = async () => {
    const monthLogs = logs.filter(log => log.date.startsWith(selectedMonth));
    const hours = monthLogs.reduce((sum, log) => sum + log.hours, 0);
    const placements = monthLogs.reduce((sum, log) => sum + parsePlacementsCount(log.placements), 0);
    const showings = monthLogs.reduce((sum, log) => sum + log.videos, 0);
    
    // Count visits: return visits logged this month or unique count of visits made
    const visits = monthLogs.reduce((sum, log) => sum + log.returnVisitsCount, 0);
    // Count active Bible studies in return visits list
    const activeStudies = returnVisits.filter(rv => rv.isBibleStudy).length;

    const [year, month] = selectedMonth.split('-');
    const monthName = new Date(Number(year), Number(month) - 1).toLocaleString('default', { month: 'long' });

    const reportMessage = `📖 My Ministry Report - ${monthName} ${year}
-------------------------
Hours: ${hours.toFixed(2)}
Placements: ${placements}
Video Showings: ${showings}
Return Visits: ${visits > 0 ? visits : '—'}
Bible Studies: ${activeStudies}
-------------------------
Logged via MyTime App`;

    try {
      await Share.share({
        message: reportMessage,
        title: `Ministry Report - ${monthName} ${year}`
      });
    } catch (e) {
      console.error(e);
    }
  };

  // --- DATA BACKUP & EXPORTS (CSV / JSON) ---
  const handleExportData = async (format: 'csv' | 'json') => {
    let contentString = '';
    let filename = `mytime_backup_${activeServiceYear}`;

    if (format === 'json') {
      contentString = JSON.stringify({ logs, returnVisits }, null, 2);
      filename += '.json';
    } else {
      // Generate clean CSV string
      const headers = ['ID', 'Date', 'Hours', 'Placements', 'Videos', 'Notes', 'Category'];
      const rows = logs.map(log => [
        log.id,
        log.date,
        log.hours,
        `"${log.placements.replace(/"/g, '""')}"`,
        log.videos,
        `"${log.notes.replace(/"/g, '""')}"`,
        log.category
      ]);
      contentString = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
      filename += '.csv';
    }

    try {
      if (Platform.OS === 'web') {
        // Standard Web browser file downloader trigger
        const element = document.createElement("a");
        const file = new Blob([contentString], {type: 'text/plain'});
        element.href = URL.createObjectURL(file);
        element.download = filename;
        document.body.appendChild(element);
        element.click();
        document.body.removeChild(element);
        Alert.alert('Success', `${format.toUpperCase()} Backup downloaded successfully.`);
      } else {
        // Native mobile file exporter via Expo FileSystem & Sharing
        const fileUri = `${FileSystem.documentDirectory}${filename}`;
        await FileSystem.writeAsStringAsync(fileUri, contentString, { encoding: FileSystem.EncodingType.UTF8 });
        
        await Sharing.shareAsync(fileUri);
      }
    } catch (e) {
      console.error(e);
      Alert.alert('Backup Failed', 'Failed to generate export file.');
    }
  };

  const handleImportData = async () => {
    if (!importJsonString) {
      Alert.alert('Required', 'Please paste a valid JSON backup string.');
      return;
    }

    try {
      const parsed = JSON.parse(importJsonString);
      if (!parsed.logs || !parsed.returnVisits) {
        Alert.alert('Import Failed', 'Invalid backup format. Missing logs or returnVisits arrays.');
        return;
      }

      // Merge and save to store
      await AsyncStorage.setItem('@mytime_logs', JSON.stringify(parsed.logs));
      await AsyncStorage.setItem('@mytime_rvs', JSON.stringify(parsed.returnVisits));
      
      Alert.alert(
        'Restore Success', 
        `Successfully restored ${parsed.logs.length} service logs and ${parsed.returnVisits.length} return visits. Refresh the app to apply.`,
        [{ text: 'OK', onPress: () => setShowBackupPanel(false) }]
      );
      setImportJsonString('');
    } catch (e) {
      console.error(e);
      Alert.alert('Import Failed', 'Invalid JSON syntax. Ensure the backup code is copied correctly.');
    }
  };

  return (
    <FluidBackground>
      <ScrollView contentContainerStyle={styles.container}>
        
        <View style={styles.headerRow}>
          <Text style={[styles.title, { color: currentColors.textPrimary }]}>Service Reports</Text>
          <TouchableOpacity 
            onPress={() => setShowBackupPanel(!showBackupPanel)}
            style={[styles.backupBtn, { borderColor: currentColors.glassBorder }]}
          >
            <Download size={18} color={currentColors.accentCyan} />
          </TouchableOpacity>
        </View>

        {/* --- DYNAMIC BACKUP DASHBOARD PANEL --- */}
        {showBackupPanel && (
          <GlassCard style={styles.backupCard}>
            <Text style={[styles.backupTitle, { color: currentColors.textPrimary }]}>Data Backups & Exports</Text>
            
            <View style={styles.exportOptions}>
              <TouchableOpacity 
                onPress={() => handleExportData('json')}
                style={[styles.exportBtn, { borderColor: currentColors.glassBorder }]}
              >
                <Download size={16} color={currentColors.textPrimary} style={{ marginRight: 6 }} />
                <Text style={{ color: currentColors.textPrimary, fontSize: 13, fontWeight: '600' }}>Export JSON</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                onPress={() => handleExportData('csv')}
                style={[styles.exportBtn, { borderColor: currentColors.glassBorder }]}
              >
                <Download size={16} color={currentColors.textPrimary} style={{ marginRight: 6 }} />
                <Text style={{ color: currentColors.textPrimary, fontSize: 13, fontWeight: '600' }}>Export CSV</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.importSection}>
              <Text style={[styles.importHeading, { color: currentColors.textSecondary }]}>Import JSON Backup</Text>
              <GlassInput
                placeholder="Paste backup JSON string here..."
                value={importJsonString}
                onChangeText={setImportJsonString}
                multiline
                style={styles.importInput}
              />
              <GlassButton 
                title="Restore Backup"
                onPress={handleImportData}
                variant="accent"
                style={styles.restoreBtn}
              />
            </View>
          </GlassCard>
        )}

        {/* --- JW SERVICE YEAR SERVICE STATS --- */}
        <GlassCard style={styles.yearStatsCard}>
          <View style={styles.yearHeader}>
            <TrendingUp size={20} color={currentColors.accentCyan} />
            <Text style={[styles.yearStatsTitle, { color: currentColors.textPrimary }]}>
              JW Service Year {activeServiceYear}
            </Text>
          </View>

          <View style={styles.yearMetricsRow}>
            <View style={styles.yearMetricItem}>
              <Clock size={20} color={currentColors.accentCyan} />
              <Text style={[styles.yearMetricVal, { color: currentColors.textPrimary }]}>
                {yearHours.toFixed(1)}h
              </Text>
              <Text style={[styles.yearMetricLabel, { color: currentColors.textSecondary }]}>Total Hours</Text>
            </View>

            <View style={styles.yearMetricItem}>
              <BookOpen size={20} color={currentColors.accentCyan} />
              <Text style={[styles.yearMetricVal, { color: currentColors.textPrimary }]}>
                {yearPlacements}
              </Text>
              <Text style={[styles.yearMetricLabel, { color: currentColors.textSecondary }]}>Placements</Text>
            </View>

            <View style={styles.yearMetricItem}>
              <Tv size={20} color={currentColors.accentCyan} />
              <Text style={[styles.yearMetricVal, { color: currentColors.textPrimary }]}>
                {yearVideos}
              </Text>
              <Text style={[styles.yearMetricLabel, { color: currentColors.textSecondary }]}>Showings</Text>
            </View>
          </View>

          {/* Pioneer Quotas Visual progression */}
          <View style={styles.quotaBlock}>
            <Text style={[styles.quotaHeading, { color: currentColors.textPrimary }]}>Yearly Hour Progress</Text>
            <View style={[styles.progressBarBg, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)' }]}>
              <View 
                style={[
                  styles.progressBarFill, 
                  { 
                    width: `${Math.min((yearHours / yearlyGoalHours) * 100, 100)}%`,
                    backgroundColor: currentColors.accentPurple
                  }
                ]} 
              />
            </View>
            <View style={styles.quotaDetails}>
              <Text style={[styles.quotaText, { color: currentColors.textSecondary }]}>
                Goal: {yearlyGoalHours}h
              </Text>
              <Text style={[styles.quotaText, { color: currentColors.accentCyan }]}>
                {remainingYearlyHours.toFixed(1)}h remaining
              </Text>
            </View>
          </View>
        </GlassCard>

        {/* --- PIONEER PERFORMANCE FORECAST --- */}
        <GlassCard style={styles.forecastCard}>
          <View style={styles.forecastHeader}>
            <Goal size={20} color={currentColors.accentPurple} />
            <Text style={[styles.forecastTitle, { color: currentColors.textPrimary }]}>Pioneer Hour Estimator</Text>
          </View>
          <View style={styles.forecastMetricsGrid}>
            <View style={[styles.forecastMetric, { borderColor: currentColors.glassBorder }]}>
              <Text style={[styles.forecastVal, { color: currentColors.textPrimary }]}>
                {averageMonthlyHours.toFixed(1)}h
              </Text>
              <Text style={[styles.forecastLabel, { color: currentColors.textSecondary }]}>Monthly Average</Text>
            </View>

            <View style={[styles.forecastMetric, { borderColor: currentColors.glassBorder }]}>
              <Text style={[styles.forecastVal, { color: currentColors.accentCyan }]}>
                {targetMonthlyHours.toFixed(1)}h
              </Text>
              <Text style={[styles.forecastLabel, { color: currentColors.textSecondary }]}>Target per Month</Text>
            </View>
          </View>
          <Text style={[styles.forecastHint, { color: currentColors.textSecondary }]}>
            💡 Mapped across {monthsRemaining} remaining months in the service year to hit your Pioneer quota!
          </Text>
        </GlassCard>

        {/* --- MONTHLY REPORT SHARE SHEET PANEL --- */}
        <GlassCard style={styles.shareCard}>
          <Text style={[styles.shareCardTitle, { color: currentColors.textPrimary }]}>Submit Monthly Report</Text>
          <Text style={[styles.shareCardDesc, { color: currentColors.textSecondary }]}>
            Select the month to format and instantly text/message your report to the Congregation Secretary.
          </Text>
          
          <GlassInput
            placeholder="Select Month (YYYY-MM)"
            value={selectedMonth}
            onChangeText={setSelectedMonth}
            style={styles.monthInput}
          />

          <TouchableOpacity 
            onPress={handleShareReport}
            style={[styles.shareBtn, { backgroundColor: currentColors.accentPurple }]}
          >
            <Share2 size={18} color="#FFF" style={{ marginRight: 8 }} />
            <Text style={styles.shareBtnText}>Submit Monthly Report</Text>
          </TouchableOpacity>
        </GlassCard>

      </ScrollView>
    </FluidBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 44 : 20,
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    marginTop: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
  },
  backupBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.01)',
  },

  // Backup Card
  backupCard: {
    marginBottom: 20,
    padding: 18,
  },
  backupTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 14,
  },
  exportOptions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.01)',
    width: '48%',
    justifyContent: 'center',
  },
  importSection: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
    paddingTop: 14,
  },
  importHeading: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  importInput: {
    height: 80,
    fontSize: 12,
    textAlignVertical: 'top',
  },
  restoreBtn: {
    marginTop: 10,
  },

  // Service Year Card
  yearStatsCard: {
    marginBottom: 20,
    padding: 20,
  },
  yearHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  yearStatsTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginLeft: 8,
  },
  yearMetricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 20,
  },
  yearMetricItem: {
    alignItems: 'center',
  },
  yearMetricVal: {
    fontSize: 20,
    fontWeight: '800',
    marginTop: 6,
  },
  yearMetricLabel: {
    fontSize: 11,
    marginTop: 2,
  },
  quotaBlock: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
    paddingTop: 16,
  },
  quotaHeading: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  progressBarBg: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 6,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  quotaDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  quotaText: {
    fontSize: 12,
    fontWeight: '600',
  },

  // Forecast Card
  forecastCard: {
    marginBottom: 20,
    padding: 18,
  },
  forecastHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  forecastTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginLeft: 8,
  },
  forecastMetricsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  forecastMetric: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
    marginHorizontal: 4,
    backgroundColor: 'rgba(255,255,255,0.01)',
  },
  forecastVal: {
    fontSize: 18,
    fontWeight: '800',
  },
  forecastLabel: {
    fontSize: 11,
    marginTop: 4,
  },
  forecastHint: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 6,
  },

  // Share Card
  shareCard: {
    marginBottom: 20,
    padding: 20,
  },
  shareCardTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  shareCardDesc: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 16,
  },
  monthInput: {
    marginBottom: 14,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 16,
  },
  shareBtnText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
