import React from 'react';
import { Pressable, Text, StyleSheet, StyleProp, ViewStyle, TextStyle, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSettingsStore } from '../store/useSettingsStore';
import { COLORS } from '../theme';

interface GlassButtonProps {
  onPress: () => void;
  title: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  variant?: 'primary' | 'secondary' | 'accent';
  disabled?: boolean;
}

export const GlassButton: React.FC<GlassButtonProps> = ({
  onPress,
  title,
  style,
  textStyle,
  variant = 'primary',
  disabled = false,
}) => {
  const { theme } = useSettingsStore();
  const isDark = theme === 'dark';
  const currentColors = isDark ? COLORS.dark : COLORS.light;

  const triggerHaptic = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  };

  const handlePress = () => {
    if (disabled) return;
    triggerHaptic();
    onPress();
  };

  const getButtonStyle = (pressed: boolean): StyleProp<ViewStyle> => {
    const base: ViewStyle = {
      ...styles.button,
      opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
    };

    if (variant === 'primary') {
      base.backgroundColor = currentColors.glassBg;
      base.borderColor = currentColors.glassBorder;
    } else if (variant === 'secondary') {
      base.backgroundColor = 'transparent';
      base.borderColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)';
    } else if (variant === 'accent') {
      base.backgroundColor = currentColors.accentPurple;
      base.borderColor = currentColors.accentPurple;
    }

    return base;
  };

  return (
    <Pressable
      onPress={handlePress}
      style={({ pressed }) => [getButtonStyle(pressed), style]}
      disabled={disabled}
    >
      <Text
        style={[
          styles.text,
          {
            color: variant === 'accent' ? '#FFFFFF' : currentColors.textPrimary,
          },
          textStyle,
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: {
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  text: {
    fontSize: 16,
    fontWeight: '600',
  },
});

export default GlassButton;
