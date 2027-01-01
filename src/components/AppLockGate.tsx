import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { GlassCard } from './GlassCard';
import { GlassButton } from './GlassButton';
import { GlassInput } from './GlassInput';
import { COLORS } from '../theme';
import { useSettingsStore } from '../store/useSettingsStore';
import { verifyAppLockPasscode } from '../lib/appLock';

interface AppLockGateProps {
  children: React.ReactNode;
}

export function AppLockGate({ children }: AppLockGateProps) {
  const { theme, appLockEnabled } = useSettingsStore();
  const currentColors = theme === 'dark' ? COLORS.dark : COLORS.light;
  const [unlocked, setUnlocked] = useState(!appLockEnabled);
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setUnlocked(!appLockEnabled);
    setPasscode('');
    setError('');
  }, [appLockEnabled]);

  const unlockWithBiometrics = async () => {
    if (Platform.OS === 'web') return;
    setBusy(true);
    setError('');
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hasHardware || !enrolled) {
        setError('Biometrics are not available. Enter your passcode.');
        return;
      }
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock return-visit notes',
        fallbackLabel: 'Use passcode',
      });
      if (result.success) setUnlocked(true);
      else setError('Authentication was cancelled or failed.');
    } catch {
      setError('Unable to use biometrics on this device.');
    } finally {
      setBusy(false);
    }
  };

  const unlockWithPasscode = async () => {
    setBusy(true);
    setError('');
    try {
      const ok = await verifyAppLockPasscode(passcode);
      if (ok) setUnlocked(true);
      else setError('Incorrect passcode.');
    } finally {
      setBusy(false);
    }
  };

  if (!appLockEnabled || unlocked) return <>{children}</>;

  return (
    <View style={styles.wrap}>
      <GlassCard style={styles.card}>
        <Text style={[styles.title, { color: currentColors.textPrimary }]}>Return visits locked</Text>
        <Text style={[styles.desc, { color: currentColors.textSecondary }]}>
          Unlock with biometrics or your app passcode to view names, addresses, and notes.
        </Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <GlassInput
          placeholder="Passcode"
          value={passcode}
          onChangeText={setPasscode}
          secureTextEntry
          keyboardType="number-pad"
          style={{ marginBottom: 12 }}
        />
        {busy ? (
          <ActivityIndicator color={currentColors.accentPurple} />
        ) : (
          <>
            <GlassButton title="Unlock with passcode" onPress={unlockWithPasscode} variant="accent" />
            {Platform.OS !== 'web' ? (
              <GlassButton
                title="Unlock with biometrics"
                onPress={unlockWithBiometrics}
                variant="secondary"
                style={{ marginTop: 10 }}
              />
            ) : null}
          </>
        )}
      </GlassCard>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    padding: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 8,
  },
  desc: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 16,
  },
  error: {
    color: '#EF4444',
    marginBottom: 12,
  },
});

export default AppLockGate;
