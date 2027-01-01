import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../theme';
import { useSettingsStore } from '../store/useSettingsStore';
import { monthLabel } from '../lib/ministry';

interface MonthChartProps {
  values: { month: string; hours: number; studies: number }[];
  pioneer: boolean;
}

export function MonthChart({ values, pioneer }: MonthChartProps) {
  const { theme } = useSettingsStore();
  const currentColors = theme === 'dark' ? COLORS.dark : COLORS.light;
  const max = Math.max(1, ...values.map((item) => (pioneer ? item.hours : item.studies)));

  return (
    <View>
      <View style={styles.chartRow}>
        {values.map((item) => {
          const amount = pioneer ? item.hours : item.studies;
          const height = amount <= 0 ? 0 : Math.max(6, (amount / max) * 92);
          return (
            <View key={item.month} style={styles.barCol}>
              <Text style={[styles.barValue, { color: currentColors.textSecondary }]}>
                {pioneer ? amount.toFixed(0) : amount}
              </Text>
              <View style={[styles.barTrack, { backgroundColor: theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)' }]}>
                <View
                  style={[
                    styles.barFill,
                    {
                      height,
                      backgroundColor: pioneer ? currentColors.accentPurple : currentColors.accentCyan,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.barLabel, { color: currentColors.textSecondary }]}>
                {item.month.slice(2)}
              </Text>
            </View>
          );
        })}
      </View>
      <Text style={[styles.caption, { color: currentColors.textSecondary }]}>
        {pioneer ? 'Hours by month' : 'Bible studies by month'} · {monthLabel(values[0]?.month ?? '')} to {monthLabel(values[values.length - 1]?.month ?? '')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    minHeight: 130,
    gap: 4,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
  },
  barValue: {
    fontSize: 9,
    marginBottom: 4,
  },
  barTrack: {
    width: '70%',
    height: 96,
    borderRadius: 8,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 8,
  },
  barLabel: {
    fontSize: 9,
    marginTop: 4,
  },
  caption: {
    fontSize: 11,
    marginTop: 10,
    textAlign: 'center',
  },
});

export default MonthChart;
