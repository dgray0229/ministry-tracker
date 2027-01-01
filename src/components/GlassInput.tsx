import React, { useState } from 'react';
import { TextInput, StyleSheet, TextInputProps, StyleProp, ViewStyle, TextStyle, Platform, View } from 'react-native';
import { useSettingsStore } from '../store/useSettingsStore';
import { COLORS } from '../theme';

interface GlassInputProps extends TextInputProps {
  style?: StyleProp<TextStyle>;
  containerStyle?: StyleProp<ViewStyle>;
}

export const GlassInput: React.FC<GlassInputProps> = ({
  style,
  containerStyle,
  ...props
}) => {
  const { theme } = useSettingsStore();
  const isDark = theme === 'dark';
  const currentColors = isDark ? COLORS.dark : COLORS.light;
  const [isFocused, setIsFocused] = useState(false);

  const getBorderColor = () => {
    if (isFocused) {
      return currentColors.accentPurple;
    }
    return isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)';
  };

  const getShadowStyle = (): ViewStyle => {
    if (!isFocused) return {};
    return {
      shadowColor: currentColors.accentPurple,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.25,
      shadowRadius: 10,
      elevation: 2,
    };
  };

  return (
    <View style={[styles.wrapper, getShadowStyle(), containerStyle]}>
      <TextInput
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        placeholderTextColor={isDark ? 'rgba(255, 255, 255, 0.4)' : 'rgba(0, 0, 0, 0.4)'}
        style={[
          styles.input,
          {
            backgroundColor: isDark ? 'rgba(255, 255, 255, 0.02)' : 'rgba(255, 255, 255, 0.45)',
            borderColor: getBorderColor(),
            color: currentColors.textPrimary,
          },
          style,
        ]}
        {...props}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: 16,
  },
  input: {
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    fontSize: 16,
  },
});

export default GlassInput;
