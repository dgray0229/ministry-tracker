import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import { initializeAuth, getAuth, getReactNativePersistence, type Auth } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// Expo inlines EXPO_PUBLIC_* only when each name is read with dot notation.
const apiKey = (process.env.EXPO_PUBLIC_FIREBASE_API_KEY || '').trim();
const authDomain = (process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || '').trim();
const projectId = (process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || '').trim();
const storageBucket = (process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || '').trim();
const messagingSenderId = (process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '').trim();
const appId = (process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '').trim();

const REQUIRED_FIREBASE_ENV = [
  ['EXPO_PUBLIC_FIREBASE_API_KEY', apiKey],
  ['EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN', authDomain],
  ['EXPO_PUBLIC_FIREBASE_PROJECT_ID', projectId],
  ['EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET', storageBucket],
  ['EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID', messagingSenderId],
  ['EXPO_PUBLIC_FIREBASE_APP_ID', appId],
] as const;

function looksLikePlaceholder(value: string): boolean {
  const lower = value.toLowerCase();
  return (
    lower.includes('placeholder') ||
    lower.includes('fakekey') ||
    lower.includes('your_') ||
    lower.includes('changeme')
  );
}

const missingKeys = REQUIRED_FIREBASE_ENV.filter(([, value]) => !value).map(([name]) => name);
const placeholderKeys = REQUIRED_FIREBASE_ENV.filter(([, value]) => value && looksLikePlaceholder(value)).map(
  ([name]) => name
);

function buildConfigError(): string | null {
  if (missingKeys.length > 0) {
    return `Firebase is not configured. Add ${missingKeys.join(', ')} to a .env file from the my-ministry-fa976 web app config, then restart Expo.`;
  }
  if (placeholderKeys.length > 0) {
    return `Firebase config still contains placeholder values in ${placeholderKeys.join(', ')}. Replace them with the my-ministry-fa976 web app config.`;
  }
  return null;
}

export const firebaseConfigError = buildConfigError();
export const firebaseReady = firebaseConfigError === null;

const firebaseConfig = {
  apiKey,
  authDomain,
  projectId,
  storageBucket,
  messagingSenderId,
  appId,
};

function createAuth(app: FirebaseApp): Auth {
  try {
    return initializeAuth(app, {
      persistence: Platform.OS === 'web' ? undefined : getReactNativePersistence(AsyncStorage),
    });
  } catch {
    return getAuth(app);
  }
}

function createDb(app: FirebaseApp): Firestore {
  try {
    return initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: Platform.OS === 'web' ? persistentMultipleTabManager() : undefined,
      }),
    });
  } catch {
    return getFirestore(app);
  }
}

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let auth: Auth | null = null;

if (firebaseReady) {
  app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
  db = createDb(app);
  auth = createAuth(app);
}

export { app, db, auth };
