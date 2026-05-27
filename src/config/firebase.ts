import { initializeApp, getApps, getApp } from 'firebase/app';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// Standard Firebase config - defaults to the active project settings.
// These credentials can be replaced/injected via environment variables or direct replacement.
const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || "AIzaSyFakeKey-PlaceholderForSyncServices",
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || "ai-portfolio-33772503-b6c38.firebaseapp.com",
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || "ai-portfolio-33772503-b6c38",
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || "ai-portfolio-33772503-b6c38.appspot.com",
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "763465982792",
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || "1:763465982792:web:placeholder",
};

// Initialize Firebase App
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Initialize Firestore with robust persistent local cache for offline-first design
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: Platform.OS === 'web' ? persistentMultipleTabManager() : undefined,
  }),
});

// Initialize Firebase Auth with persistent AsyncStorage session state
const auth = initializeAuth(app, {
  persistence: Platform.OS === 'web' ? undefined : getReactNativePersistence(AsyncStorage),
});

export { app, db, auth };
