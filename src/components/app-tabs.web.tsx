import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
  TabTriggerSlotProps,
  TabListProps,
} from 'expo-router/ui';
import { Pressable, View, StyleSheet } from 'react-native';

import { ThemedText } from './themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useSettingsStore } from '@/store/useSettingsStore';
import { COLORS } from '@/theme';

export default function AppTabs() {
  const { theme } = useSettingsStore();
  const canvas = theme === 'dark' ? COLORS.dark.canvas : COLORS.light.canvas;
  return (
    <Tabs>
      <TabSlot style={{ height: '100%', paddingBottom: 76, backgroundColor: canvas }} />
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="home" href="/" asChild>
            <TabButton>Home</TabButton>
          </TabTrigger>
          <TabTrigger name="explore" href="/explore" asChild>
            <TabButton>Visits</TabButton>
          </TabTrigger>
          <TabTrigger name="reports" href="/reports" asChild>
            <TabButton>Reports</TabButton>
          </TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

export function TabButton({ children, isFocused, ...props }: TabTriggerSlotProps) {
  const { theme } = useSettingsStore();
  const currentColors = theme === 'dark' ? COLORS.dark : COLORS.light;

  return (
    <Pressable {...props} style={({ pressed }) => pressed && styles.pressed}>
      <View
        style={[
          styles.tabButtonView,
          {
            backgroundColor: isFocused ? currentColors.accentPurple : 'transparent',
          },
        ]}>
        <ThemedText type="small" style={{ color: isFocused ? '#FFFFFF' : currentColors.textSecondary }}>
          {children}
        </ThemedText>
      </View>
    </Pressable>
  );
}

export function CustomTabList(props: TabListProps) {
  const { theme } = useSettingsStore();
  const currentColors = theme === 'dark' ? COLORS.dark : COLORS.light;

  return (
    <View {...props} style={[styles.tabListContainer, { backgroundColor: currentColors.canvas }]}>
      <View
        style={[
          styles.innerContainer,
          {
            backgroundColor: currentColors.glassBg,
            borderColor: currentColors.glassBorder,
          },
        ]}>
        <ThemedText type="smallBold" style={[styles.brandText, { color: currentColors.textPrimary }]}>
          MyTime
        </ThemedText>
        {props.children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tabListContainer: {
    position: 'absolute',
    width: '100%',
    bottom: 0,
    padding: Spacing.three,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
  },
  innerContainer: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.five,
    borderRadius: Spacing.five,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    flexGrow: 1,
    gap: Spacing.two,
    maxWidth: MaxContentWidth,
  },
  brandText: {
    marginRight: 'auto',
  },
  pressed: {
    opacity: 0.7,
  },
  tabButtonView: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.three,
  },
});
