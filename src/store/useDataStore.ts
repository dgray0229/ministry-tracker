import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { 
  collection, 
  doc, 
  setDoc, 
  deleteDoc, 
  onSnapshot, 
  query 
} from 'firebase/firestore';
import { db, auth } from '../config/firebase';

export interface ServiceLog {
  id: string;
  date: string; // YYYY-MM-DD
  hours: number;
  placements: string; // Changed to string for rich text inputs (e.g. "2 Watchtowers, 1 Hope brochure")
  videos: number;
  returnVisitsCount: number;
  notes: string;
  category: 'public' | 'ldc' | 'remote';
}

export interface VisitHistoryItem {
  id: string;
  date: string;
  notes: string;
  placed: string[];
}

export interface ReturnVisit {
  id: string;
  name: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  lastVisited: string | null;
  publicationsPlaced: string[];
  topicsDiscussed: string[];
  nextTopicToDiscuss: string[];
  scheduledDate: string | null; // YYYY-MM-DD
  status: 'active' | 'not-at-home' | 'moved';
  history: VisitHistoryItem[];
  isBibleStudy: boolean;
}

interface DataState {
  logs: ServiceLog[];
  returnVisits: ReturnVisit[];
  isLoading: boolean;
  
  // Local Actions
  addServiceLog: (log: Omit<ServiceLog, 'id'>) => Promise<void>;
  updateServiceLog: (id: string, log: Partial<ServiceLog>) => Promise<void>;
  deleteServiceLog: (id: string) => Promise<void>;
  
  addReturnVisit: (rv: Omit<ReturnVisit, 'id' | 'history' | 'lastVisited'>) => Promise<void>;
  updateReturnVisit: (id: string, rv: Partial<ReturnVisit>) => Promise<void>;
  deleteReturnVisit: (id: string) => Promise<void>;
  addVisitHistory: (visitId: string, historyItem: Omit<VisitHistoryItem, 'id'>) => Promise<void>;

  // Sync / Lifecycle Actions
  loadLocalData: () => Promise<void>;
  setupFirestoreSync: (userId: string) => () => void;
}

export const useDataStore = create<DataState>((set, get) => {
  let unsubscribeLogs: (() => void) | null = null;
  let unsubscribeRVs: (() => void) | null = null;

  return {
    logs: [],
    returnVisits: [],
    isLoading: false,

    loadLocalData: async () => {
      set({ isLoading: true });
      try {
        const savedLogs = await AsyncStorage.getItem('@mytime_logs');
        const savedRVs = await AsyncStorage.getItem('@mytime_rvs');
        
        set({
          logs: savedLogs ? JSON.parse(savedLogs) : [],
          returnVisits: savedRVs ? JSON.parse(savedRVs) : [],
          isLoading: false
        });
      } catch (e) {
        console.error('Failed to load local data', e);
        set({ isLoading: false });
      }
    },

    addServiceLog: async (logData) => {
      const newLog: ServiceLog = {
        ...logData,
        id: Math.random().toString(36).substring(2, 9),
      };
      
      const updatedLogs = [...get().logs, newLog];
      set({ logs: updatedLogs });
      await AsyncStorage.setItem('@mytime_logs', JSON.stringify(updatedLogs));

      // Sync to firestore if authenticated
      const user = auth.currentUser;
      if (user) {
        await setDoc(doc(db, 'users', user.uid, 'service_logs', newLog.id), newLog);
      }
    },

    updateServiceLog: async (id, updatedFields) => {
      const updatedLogs = get().logs.map(log => 
        log.id === id ? { ...log, ...updatedFields } : log
      );
      set({ logs: updatedLogs });
      await AsyncStorage.setItem('@mytime_logs', JSON.stringify(updatedLogs));

      const user = auth.currentUser;
      if (user) {
        const targetLog = updatedLogs.find(log => log.id === id);
        if (targetLog) {
          await setDoc(doc(db, 'users', user.uid, 'service_logs', id), targetLog);
        }
      }
    },

    deleteServiceLog: async (id) => {
      const updatedLogs = get().logs.filter(log => log.id !== id);
      set({ logs: updatedLogs });
      await AsyncStorage.setItem('@mytime_logs', JSON.stringify(updatedLogs));

      const user = auth.currentUser;
      if (user) {
        await deleteDoc(doc(db, 'users', user.uid, 'service_logs', id));
      }
    },

    addReturnVisit: async (rvData) => {
      const newRV: ReturnVisit = {
        ...rvData,
        id: Math.random().toString(36).substring(2, 9),
        history: [],
        lastVisited: null,
      };

      const updatedRVs = [...get().returnVisits, newRV];
      set({ returnVisits: updatedRVs });
      await AsyncStorage.setItem('@mytime_rvs', JSON.stringify(updatedRVs));

      const user = auth.currentUser;
      if (user) {
        await setDoc(doc(db, 'users', user.uid, 'return_visits', newRV.id), newRV);
      }
    },

    updateReturnVisit: async (id, updatedFields) => {
      const updatedRVs = get().returnVisits.map(rv => 
        rv.id === id ? { ...rv, ...updatedFields } : rv
      );
      set({ returnVisits: updatedRVs });
      await AsyncStorage.setItem('@mytime_rvs', JSON.stringify(updatedRVs));

      const user = auth.currentUser;
      if (user) {
        const targetRV = updatedRVs.find(rv => rv.id === id);
        if (targetRV) {
          await setDoc(doc(db, 'users', user.uid, 'return_visits', id), targetRV);
        }
      }
    },

    deleteReturnVisit: async (id) => {
      const updatedRVs = get().returnVisits.filter(rv => rv.id !== id);
      set({ returnVisits: updatedRVs });
      await AsyncStorage.setItem('@mytime_rvs', JSON.stringify(updatedRVs));

      const user = auth.currentUser;
      if (user) {
        await deleteDoc(doc(db, 'users', user.uid, 'return_visits', id));
      }
    },

    addVisitHistory: async (visitId, historyItemData) => {
      const newHistoryItem: VisitHistoryItem = {
        ...historyItemData,
        id: Math.random().toString(36).substring(2, 9),
      };

      const updatedRVs = get().returnVisits.map(rv => {
        if (rv.id === visitId) {
          const newHistory = [...rv.history, newHistoryItem];
          const newPlacements = Array.from(new Set([...rv.publicationsPlaced, ...newHistoryItem.placed]));
          
          return {
            ...rv,
            history: newHistory,
            lastVisited: newHistoryItem.date,
            publicationsPlaced: newPlacements,
          };
        }
        return rv;
      });

      set({ returnVisits: updatedRVs });
      await AsyncStorage.setItem('@mytime_rvs', JSON.stringify(updatedRVs));

      const user = auth.currentUser;
      if (user) {
        const targetRV = updatedRVs.find(rv => rv.id === visitId);
        if (targetRV) {
          await setDoc(doc(db, 'users', user.uid, 'return_visits', visitId), targetRV);
        }
      }
    },

    setupFirestoreSync: (userId) => {
      if (unsubscribeLogs) unsubscribeLogs();
      if (unsubscribeRVs) unsubscribeRVs();

      set({ isLoading: true });

      // Live sync for Service Logs
      unsubscribeLogs = onSnapshot(
        query(collection(db, 'users', userId, 'service_logs')),
        async (snapshot) => {
          const serverLogs: ServiceLog[] = [];
          snapshot.forEach(doc => {
            serverLogs.push(doc.data() as ServiceLog);
          });
          
          if (serverLogs.length > 0) {
            set({ logs: serverLogs });
            await AsyncStorage.setItem('@mytime_logs', JSON.stringify(serverLogs));
          }
        },
        (error) => console.error('Service Logs sync error', error)
      );

      // Live sync for Return Visits
      unsubscribeRVs = onSnapshot(
        query(collection(db, 'users', userId, 'return_visits')),
        async (snapshot) => {
          const serverRVs: ReturnVisit[] = [];
          snapshot.forEach(doc => {
            serverRVs.push(doc.data() as ReturnVisit);
          });

          if (serverRVs.length > 0) {
            set({ returnVisits: serverRVs });
            await AsyncStorage.setItem('@mytime_rvs', JSON.stringify(serverRVs));
          }
          set({ isLoading: false });
        },
        (error) => {
          console.error('Return Visits sync error', error);
          set({ isLoading: false });
        }
      );

      return () => {
        if (unsubscribeLogs) {
          unsubscribeLogs();
          unsubscribeLogs = null;
        }
        if (unsubscribeRVs) {
          unsubscribeRVs();
          unsubscribeRVs = null;
        }
      };
    }
  };
});
