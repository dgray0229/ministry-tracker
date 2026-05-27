import React from 'react';
import { View, StyleSheet, Platform, ViewStyle, StyleProp } from 'react-native';
import { BlurView } from 'expo-blur';
import { useSettingsStore } from '../store/useSettingsStore';
import { COLORS, GLASS_THEME } from '../theme';

interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const GlassCard: React.FC<GlassCardProps> = ({ children, style }) => {
  const { theme } = useSettingsStore();
  const isDark = theme === 'dark';
  const currentColors = isDark ? COLORS.dark : COLORS.light;

  const cardStyles = [
    styles.card,
    isDark ? styles.cardDark : styles.cardLight,
    style,
  ];

  // For Web & macOS/Windows Tauri Desktop (which runs in webview):
  if (Platform.OS === 'web') {
    return (
      <View
        style={[
          cardStyles,
          {
            backgroundColor: currentColors.glassBg,
            borderColor: currentColors.glassBorder,
            // @ts-ignore - Web-only property for glassmorphism
            backdropFilter: `blur(16px) saturate(180%)`,
            // @ts-ignore - Web-only property
            webkitBackdropFilter: `blur(16px) saturate(180%)`,
          } as any,
        ]}
      >
        {children}
      </View>
    );
  }

  // For iOS: Use native hardware-accelerated BlurView
  if (Platform.OS === 'ios') {
    return (
      <View style={styles.shadowContainer}>
        <BlurView
          intensity={isDark ? GLASS_THEME.blurIntensityDark : GLASS_THEME.blurIntensityLight}
          tint={isDark ? GLASS_THEME.blurTypeDark : GLASS_THEME.blurTypeLight}
          style={cardStyles}
        >
          {children}
        </BlurView>
      </View>
    );
  }

  // For Android: Render high-fidelity frosted overlay style
  return (
    <View
      style={[
        cardStyles,
        {
          backgroundColor: currentColors.glassBg,
          borderColor: currentColors.glassBorder,
          shadowColor: currentColors.cardShadow,
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: isDark ? 0.3 : 0.15,
          shadowRadius: 24,
          elevation: 6,
        },
      ]}
    >
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  shadowContainer: {
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 8,
  },
  card: {
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  cardLight: {
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
});

export default GlassCard;
