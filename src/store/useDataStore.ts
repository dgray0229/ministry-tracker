import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  getDocs,
  writeBatch,
} from 'firebase/firestore';
import { db, auth } from '../config/firebase';
import { normalizeLog, normalizeReturnVisit } from '../lib/ministry';
import type { BackupPayload } from '../lib/backup';

function signedInUser() {
  return auth?.currentUser ?? null;
}

function requireDb() {
  if (!db) {
    throw new Error('Firebase is not configured.');
  }
  return db;
}

export interface ServiceLog {
  id: string;
  date: string; // YYYY-MM-DD
  hours: number;
  placements: string;
  videos: number;
  returnVisitsCount: number;
  notes: string;
  category: 'public' | 'ldc' | 'remote' | 'credit';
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
  scheduledDate: string | null;
  status: 'active' | 'not-at-home' | 'moved';
  history: VisitHistoryItem[];
  isBibleStudy: boolean;
  studiedMonths?: string[];
}

export interface MonthReport {
  month: string;
  sharedInMinistry: boolean;
  remarks: string;
  submitted: boolean;
}

export type DoorStatus = 'unworked' | 'not-at-home' | 'contacted' | 'do-not-call';

export interface TerritoryDoor {
  id: string;
  label: string;
  status: DoorStatus;
  notes: string;
}

export interface TerritoryStreet {
  id: string;
  name: string;
  doors: TerritoryDoor[];
}

export interface Territory {
  id: string;
  name: string;
  streets: TerritoryStreet[];
}

interface DataState {
  logs: ServiceLog[];
  returnVisits: ReturnVisit[];
  territories: Territory[];
  monthReports: Record<string, MonthReport>;
  isLoading: boolean;

  addServiceLog: (log: Omit<ServiceLog, 'id'>) => Promise<void>;
  updateServiceLog: (id: string, log: Partial<ServiceLog>) => Promise<void>;
  deleteServiceLog: (id: string) => Promise<void>;

  addReturnVisit: (rv: Omit<ReturnVisit, 'id' | 'history' | 'lastVisited'>) => Promise<void>;
  updateReturnVisit: (id: string, rv: Partial<ReturnVisit>) => Promise<void>;
  deleteReturnVisit: (id: string) => Promise<void>;
  addVisitHistory: (visitId: string, historyItem: Omit<VisitHistoryItem, 'id'>) => Promise<void>;
  toggleStudyMonth: (visitId: string, monthKey: string) => Promise<void>;

  setMonthReport: (monthKey: string, patch: Partial<MonthReport>) => Promise<void>;

  addTerritory: (name: string) => Promise<void>;
  updateTerritory: (id: string, patch: Partial<Territory>) => Promise<void>;
  deleteTerritory: (id: string) => Promise<void>;
  addStreet: (territoryId: string, name: string) => Promise<void>;
  addDoor: (territoryId: string, streetId: string, label: string) => Promise<void>;
  updateDoor: (territoryId: string, streetId: string, doorId: string, patch: Partial<TerritoryDoor>) => Promise<void>;

  restoreBackup: (payload: BackupPayload) => Promise<void>;

  loadLocalData: () => Promise<void>;
  setupFirestoreSync: (userId: string) => () => void;
}

const LOGS_KEY = '@mytime_logs';
const RVS_KEY = '@mytime_rvs';
const TERRITORIES_KEY = '@mytime_territories';
const MONTH_REPORTS_KEY = '@mytime_month_reports';

function newId() {
  return Math.random().toString(36).substring(2, 9);
}

async function persistLogs(logs: ServiceLog[]) {
  await AsyncStorage.setItem(LOGS_KEY, JSON.stringify(logs));
}

async function persistRVs(returnVisits: ReturnVisit[]) {
  await AsyncStorage.setItem(RVS_KEY, JSON.stringify(returnVisits));
}

async function persistTerritories(territories: Territory[]) {
  await AsyncStorage.setItem(TERRITORIES_KEY, JSON.stringify(territories));
}

async function persistMonthReports(monthReports: Record<string, MonthReport>) {
  await AsyncStorage.setItem(MONTH_REPORTS_KEY, JSON.stringify(monthReports));
}

async function syncDoc(path: string[], id: string, data: object) {
  const user = signedInUser();
  if (!user || !db) return;
  await setDoc(doc(db, 'users', user.uid, path[0], id), data);
}

async function deleteRemote(collectionName: string, id: string) {
  const user = signedInUser();
  if (!user || !db) return;
  await deleteDoc(doc(db, 'users', user.uid, collectionName, id));
}

async function replaceRemoteCollection(userId: string, collectionName: string, items: { id: string }[]) {
  const firestore = requireDb();
  const existing = await getDocs(query(collection(firestore, 'users', userId, collectionName)));
  const batch = writeBatch(firestore);
  existing.forEach((item) => batch.delete(item.ref));
  items.forEach((item) => {
    batch.set(doc(firestore, 'users', userId, collectionName, item.id), item);
  });
  await batch.commit();
}

export const useDataStore = create<DataState>((set, get) => {
  let unsubscribeLogs: (() => void) | null = null;
  let unsubscribeRVs: (() => void) | null = null;
  let unsubscribeTerritories: (() => void) | null = null;
  let unsubscribeMonths: (() => void) | null = null;

  return {
    logs: [],
    returnVisits: [],
    territories: [],
    monthReports: {},
    isLoading: false,

    loadLocalData: async () => {
      set({ isLoading: true });
      try {
        const savedLogs = await AsyncStorage.getItem(LOGS_KEY);
        const savedRVs = await AsyncStorage.getItem(RVS_KEY);
        const savedTerritories = await AsyncStorage.getItem(TERRITORIES_KEY);
        const savedMonths = await AsyncStorage.getItem(MONTH_REPORTS_KEY);

        const parseArray = <T,>(raw: string | null): T[] => {
          if (!raw) return [];
          try {
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : [];
          } catch {
            return [];
          }
        };
        const parseObject = <T,>(raw: string | null, fallback: T): T => {
          if (!raw) return fallback;
          try {
            const parsed = JSON.parse(raw);
            return parsed && typeof parsed === 'object' ? parsed : fallback;
          } catch {
            return fallback;
          }
        };

        set({
          logs: parseArray<ServiceLog>(savedLogs).map(normalizeLog),
          returnVisits: parseArray<ReturnVisit>(savedRVs).map(normalizeReturnVisit),
          territories: parseArray(savedTerritories),
          monthReports: parseObject(savedMonths, {}),
          isLoading: false,
        });
      } catch (e) {
        console.error('Failed to load local data', e);
        set({ isLoading: false });
      }
    },

    addServiceLog: async (logData) => {
      const newLog: ServiceLog = normalizeLog({
        ...logData,
        id: newId(),
      });

      const updatedLogs = [...get().logs, newLog];
      set({ logs: updatedLogs });
      await persistLogs(updatedLogs);
      await syncDoc(['service_logs'], newLog.id, newLog);
    },

    updateServiceLog: async (id, updatedFields) => {
      const updatedLogs = get().logs.map((log) => (log.id === id ? normalizeLog({ ...log, ...updatedFields }) : log));
      set({ logs: updatedLogs });
      await persistLogs(updatedLogs);

      const targetLog = updatedLogs.find((log) => log.id === id);
      if (targetLog) await syncDoc(['service_logs'], id, targetLog);
    },

    deleteServiceLog: async (id) => {
      const updatedLogs = get().logs.filter((log) => log.id !== id);
      set({ logs: updatedLogs });
      await persistLogs(updatedLogs);
      await deleteRemote('service_logs', id);
    },

    addReturnVisit: async (rvData) => {
      const newRV: ReturnVisit = normalizeReturnVisit({
        ...rvData,
        id: newId(),
        history: [],
        lastVisited: null,
        studiedMonths: rvData.studiedMonths ?? [],
      });

      const updatedRVs = [...get().returnVisits, newRV];
      set({ returnVisits: updatedRVs });
      await persistRVs(updatedRVs);
      await syncDoc(['return_visits'], newRV.id, newRV);
    },

    updateReturnVisit: async (id, updatedFields) => {
      const updatedRVs = get().returnVisits.map((rv) =>
        rv.id === id ? normalizeReturnVisit({ ...rv, ...updatedFields }) : rv
      );
      set({ returnVisits: updatedRVs });
      await persistRVs(updatedRVs);

      const targetRV = updatedRVs.find((rv) => rv.id === id);
      if (targetRV) await syncDoc(['return_visits'], id, targetRV);
    },

    deleteReturnVisit: async (id) => {
      const updatedRVs = get().returnVisits.filter((rv) => rv.id !== id);
      set({ returnVisits: updatedRVs });
      await persistRVs(updatedRVs);
      await deleteRemote('return_visits', id);
    },

    addVisitHistory: async (visitId, historyItemData) => {
      const newHistoryItem: VisitHistoryItem = {
        ...historyItemData,
        id: newId(),
      };

      const updatedRVs = get().returnVisits.map((rv) => {
        if (rv.id !== visitId) return rv;
        const newHistory = [...rv.history, newHistoryItem];
        const newPlacements = Array.from(new Set([...rv.publicationsPlaced, ...newHistoryItem.placed]));
        const monthKey = newHistoryItem.date.slice(0, 7);
        const studiedMonths = rv.isBibleStudy
          ? Array.from(new Set([...(rv.studiedMonths ?? []), monthKey]))
          : rv.studiedMonths ?? [];

        return normalizeReturnVisit({
          ...rv,
          history: newHistory,
          lastVisited: newHistoryItem.date,
          publicationsPlaced: newPlacements,
          studiedMonths,
        });
      });

      set({ returnVisits: updatedRVs });
      await persistRVs(updatedRVs);

      const targetRV = updatedRVs.find((rv) => rv.id === visitId);
      if (targetRV) await syncDoc(['return_visits'], visitId, targetRV);
    },

    toggleStudyMonth: async (visitId, monthKey) => {
      const updatedRVs = get().returnVisits.map((rv) => {
        if (rv.id !== visitId) return rv;
        const current = rv.studiedMonths ?? [];
        const studiedMonths = current.includes(monthKey)
          ? current.filter((key) => key !== monthKey)
          : [...current, monthKey];
        return normalizeReturnVisit({ ...rv, studiedMonths, isBibleStudy: true });
      });
      set({ returnVisits: updatedRVs });
      await persistRVs(updatedRVs);
      const targetRV = updatedRVs.find((rv) => rv.id === visitId);
      if (targetRV) await syncDoc(['return_visits'], visitId, targetRV);
    },

    setMonthReport: async (monthKey, patch) => {
      const existing = get().monthReports[monthKey] ?? {
        month: monthKey,
        sharedInMinistry: false,
        remarks: '',
        submitted: false,
      };
      const next = { ...existing, ...patch, month: monthKey };
      const monthReports = { ...get().monthReports, [monthKey]: next };
      set({ monthReports });
      await persistMonthReports(monthReports);
      await syncDoc(['month_reports'], monthKey, next);
    },

    addTerritory: async (name) => {
      const territory: Territory = { id: newId(), name, streets: [] };
      const territories = [...get().territories, territory];
      set({ territories });
      await persistTerritories(territories);
      await syncDoc(['territories'], territory.id, territory);
    },

    updateTerritory: async (id, patch) => {
      const territories = get().territories.map((item) => (item.id === id ? { ...item, ...patch } : item));
      set({ territories });
      await persistTerritories(territories);
      const target = territories.find((item) => item.id === id);
      if (target) await syncDoc(['territories'], id, target);
    },

    deleteTerritory: async (id) => {
      const territories = get().territories.filter((item) => item.id !== id);
      set({ territories });
      await persistTerritories(territories);
      await deleteRemote('territories', id);
    },

    addStreet: async (territoryId, name) => {
      const territories = get().territories.map((territory) => {
        if (territory.id !== territoryId) return territory;
        return {
          ...territory,
          streets: [...territory.streets, { id: newId(), name, doors: [] }],
        };
      });
      set({ territories });
      await persistTerritories(territories);
      const target = territories.find((item) => item.id === territoryId);
      if (target) await syncDoc(['territories'], territoryId, target);
    },

    addDoor: async (territoryId, streetId, label) => {
      const territories = get().territories.map((territory) => {
        if (territory.id !== territoryId) return territory;
        return {
          ...territory,
          streets: territory.streets.map((street) =>
            street.id === streetId
              ? {
                  ...street,
                  doors: [...street.doors, { id: newId(), label, status: 'unworked' as const, notes: '' }],
                }
              : street
          ),
        };
      });
      set({ territories });
      await persistTerritories(territories);
      const target = territories.find((item) => item.id === territoryId);
      if (target) await syncDoc(['territories'], territoryId, target);
    },

    updateDoor: async (territoryId, streetId, doorId, patch) => {
      const territories = get().territories.map((territory) => {
        if (territory.id !== territoryId) return territory;
        return {
          ...territory,
          streets: territory.streets.map((street) =>
            street.id === streetId
              ? {
                  ...street,
                  doors: street.doors.map((door) => (door.id === doorId ? { ...door, ...patch } : door)),
                }
              : street
          ),
        };
      });
      set({ territories });
      await persistTerritories(territories);
      const target = territories.find((item) => item.id === territoryId);
      if (target) await syncDoc(['territories'], territoryId, target);
    },

    restoreBackup: async (payload) => {
      const logs = (payload.logs ?? []).map(normalizeLog);
      const returnVisits = (payload.returnVisits ?? []).map(normalizeReturnVisit);
      const territories = payload.territories ?? [];
      const monthReports = payload.monthReports ?? {};
      set({ logs, returnVisits, territories, monthReports });
      await persistLogs(logs);
      await persistRVs(returnVisits);
      await persistTerritories(territories);
      await persistMonthReports(monthReports);

      const user = signedInUser();
      if (user && db) {
        await replaceRemoteCollection(user.uid, 'service_logs', logs);
        await replaceRemoteCollection(user.uid, 'return_visits', returnVisits);
        await replaceRemoteCollection(user.uid, 'territories', territories);
        await replaceRemoteCollection(
          user.uid,
          'month_reports',
          Object.values(monthReports).map((report) => ({ ...report, id: report.month }))
        );
      }
    },

    setupFirestoreSync: (userId) => {
      if (unsubscribeLogs) unsubscribeLogs();
      if (unsubscribeRVs) unsubscribeRVs();
      if (unsubscribeTerritories) unsubscribeTerritories();
      if (unsubscribeMonths) unsubscribeMonths();

      if (!db) {
        set({ isLoading: false });
        return () => undefined;
      }

      const firestore = db;
      set({ isLoading: true });

      const applySnapshot = async <T,>(
        snapshot: { forEach: (cb: (doc: { data: () => T }) => void) => void; metadata: { fromCache: boolean } },
        setter: (items: T[]) => void,
        persist: (items: T[]) => Promise<void>,
        normalize?: (item: T) => T
      ) => {
        const items: T[] = [];
        snapshot.forEach((item) => {
          const data = item.data();
          items.push(normalize ? normalize(data) : data);
        });
        if (items.length > 0 || !snapshot.metadata.fromCache) {
          setter(items);
          await persist(items);
        }
      };

      unsubscribeLogs = onSnapshot(
        query(collection(firestore, 'users', userId, 'service_logs')),
        async (snapshot) => {
          await applySnapshot(
            snapshot as any,
            (logs) => set({ logs }),
            persistLogs,
            (log) => normalizeLog(log as ServiceLog)
          );
        },
        (error) => console.error('Service Logs sync error', error)
      );

      unsubscribeRVs = onSnapshot(
        query(collection(firestore, 'users', userId, 'return_visits')),
        async (snapshot) => {
          await applySnapshot(
            snapshot as any,
            (returnVisits) => set({ returnVisits }),
            persistRVs,
            (rv) => normalizeReturnVisit(rv as ReturnVisit)
          );
          set({ isLoading: false });
        },
        (error) => {
          console.error('Return Visits sync error', error);
          set({ isLoading: false });
        }
      );

      unsubscribeTerritories = onSnapshot(
        query(collection(firestore, 'users', userId, 'territories')),
        async (snapshot) => {
          await applySnapshot(snapshot as any, (territories) => set({ territories }), persistTerritories);
        },
        (error) => console.error('Territories sync error', error)
      );

      unsubscribeMonths = onSnapshot(
        query(collection(firestore, 'users', userId, 'month_reports')),
        async (snapshot) => {
          const monthReports: Record<string, MonthReport> = {};
          snapshot.forEach((item) => {
            const data = item.data() as MonthReport & { id?: string };
            const key = data.month || data.id || item.id;
            monthReports[key] = {
              month: key,
              sharedInMinistry: Boolean(data.sharedInMinistry),
              remarks: data.remarks ?? '',
              submitted: Boolean(data.submitted),
            };
          });
          if (Object.keys(monthReports).length > 0 || !snapshot.metadata.fromCache) {
            set({ monthReports });
            await persistMonthReports(monthReports);
          }
        },
        (error) => console.error('Month reports sync error', error)
      );

      return () => {
        unsubscribeLogs?.();
        unsubscribeRVs?.();
        unsubscribeTerritories?.();
        unsubscribeMonths?.();
        unsubscribeLogs = null;
        unsubscribeRVs = null;
        unsubscribeTerritories = null;
        unsubscribeMonths = null;
      };
    },
  };
});
