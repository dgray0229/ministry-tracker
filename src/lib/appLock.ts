import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

const PASSCODE_KEY = 'mytime_app_lock_passcode';

async function storageGet(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return AsyncStorage.getItem(key);
  }
  try {
    const available = await SecureStore.isAvailableAsync();
    if (available) return SecureStore.getItemAsync(key);
  } catch {
    // Fall through to AsyncStorage when SecureStore is unavailable.
  }
  return AsyncStorage.getItem(key);
}

async function storageSet(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(key, value);
    return;
  }
  try {
    const available = await SecureStore.isAvailableAsync();
    if (available) {
      await SecureStore.setItemAsync(key, value);
      return;
    }
  } catch {
    // Fall through to AsyncStorage when SecureStore is unavailable.
  }
  await AsyncStorage.setItem(key, value);
}

async function storageDelete(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(key);
    return;
  }
  try {
    const available = await SecureStore.isAvailableAsync();
    if (available) await SecureStore.deleteItemAsync(key);
  } catch {
    // Ignore native delete failures and still clear AsyncStorage.
  }
  await AsyncStorage.removeItem(key);
}

export async function hashPasscode(passcode: string): Promise<string> {
  const value = `mytime:${passcode}`;
  if (globalThis.crypto?.subtle) {
    const data = new TextEncoder().encode(value);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
  }
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0;
  }
  return String(hash);
}

export async function saveAppLockPasscode(passcode: string): Promise<void> {
  await storageSet(PASSCODE_KEY, await hashPasscode(passcode));
}

export async function hasAppLockPasscode(): Promise<boolean> {
  return Boolean(await storageGet(PASSCODE_KEY));
}

export async function verifyAppLockPasscode(passcode: string): Promise<boolean> {
  const saved = await storageGet(PASSCODE_KEY);
  if (!saved) return false;
  return saved === (await hashPasscode(passcode));
}

export async function clearAppLockPasscode(): Promise<void> {
  await storageDelete(PASSCODE_KEY);
}
