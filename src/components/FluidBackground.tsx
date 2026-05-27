import React from 'react';
import { View, StyleSheet, SafeAreaView, StatusBar, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSettingsStore } from '../store/useSettingsStore';
import { COLORS } from '../theme';

interface FluidBackgroundProps {
  children: React.ReactNode;
}

export const FluidBackground: React.FC<FluidBackgroundProps> = ({ children }) => {
  const { theme } = useSettingsStore();

  const isDark = theme === 'dark';
  const currentColors = isDark ? COLORS.dark : COLORS.light;

  return (
    <View style={styles.container}>
      <StatusBar 
        barStyle={isDark ? 'light-content' : 'dark-content'} 
        backgroundColor={Platform.OS === 'android' ? 'transparent' : undefined}
        translucent
      />
      <LinearGradient
        colors={[
          currentColors.gradientStart,
          currentColors.gradientMiddle,
          currentColors.gradientEnd,
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFillObject}
      />
      <SafeAreaView style={styles.safeArea}>
        {children}
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
});
export default FluidBackground;
