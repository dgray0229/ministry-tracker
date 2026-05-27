import { StyleSheet } from 'react-native';

export const COLORS = {
  dark: {
    canvas: '#090A0F',
    gradientStart: '#1F1A3A',
    gradientMiddle: '#0D1E36',
    gradientEnd: '#1C0F24',
    glassBg: 'rgba(255, 255, 255, 0.06)',
    glassBorder: 'rgba(255, 255, 255, 0.12)',
    textPrimary: '#FFFFFF',
    textSecondary: '#94A3B8',
    accentPurple: '#A855F7',
    accentCyan: '#06B6D4',
    accentGlow: 'rgba(168, 85, 247, 0.15)',
    cardShadow: 'rgba(0, 0, 0, 0.25)',
  },
  light: {
    canvas: '#F3F4F6',
    gradientStart: '#EEF2F6',
    gradientMiddle: '#E0E7FF',
    gradientEnd: '#FAE8FF',
    glassBg: 'rgba(255, 255, 255, 0.45)',
    glassBorder: 'rgba(255, 255, 255, 0.3)',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    accentPurple: '#7C3AED',
    accentCyan: '#0284C7',
    accentGlow: 'rgba(124, 58, 237, 0.1)',
    cardShadow: 'rgba(31, 38, 135, 0.08)',
  }
};

export const GLASS_THEME = {
  blurIntensityDark: 80,
  blurIntensityLight: 30,
  blurTypeDark: 'dark' as const,
  blurTypeLight: 'light' as const,
};

export const styles = StyleSheet.create({
  // Global canvas container
  fluidContainer: {
    flex: 1,
  },
  // Unified glassmorphism card style
  glassCard: {
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  // Dark specific card properties (with shadows and top specularity)
  glassCardDark: {
    backgroundColor: COLORS.dark.glassBg,
    borderColor: COLORS.dark.glassBorder,
    shadowColor: COLORS.dark.cardShadow,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.3,
    shadowRadius: 32,
    elevation: 8,
  },
  // Light specific card properties
  glassCardLight: {
    backgroundColor: COLORS.light.glassBg,
    borderColor: COLORS.light.glassBorder,
    shadowColor: COLORS.light.cardShadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 4,
  },
  // Interactive element inputs
  glassInput: {
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    fontSize: 16,
  },
  glassInputDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderColor: 'rgba(255, 255, 255, 0.08)',
    color: COLORS.dark.textPrimary,
  },
  glassInputLight: {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderColor: 'rgba(0, 0, 0, 0.08)',
    color: COLORS.light.textPrimary,
  },
  // Action buttons
  glassButton: {
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
});
