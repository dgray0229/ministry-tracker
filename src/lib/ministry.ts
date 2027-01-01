import type { MinistryRole } from '../store/useSettingsStore';
import type { ReturnVisit, ServiceLog } from '../store/useDataStore';

export const CREDIT_HOUR_CAP = 55;

export const ROLE_OPTIONS: { id: MinistryRole; label: string; goal: number }[] = [
  { id: 'publisher', label: 'Publisher', goal: 0 },
  { id: 'aux-pioneer-15', label: 'Auxiliary pioneer (15)', goal: 15 },
  { id: 'aux-pioneer-30', label: 'Auxiliary pioneer (30)', goal: 30 },
  { id: 'regular-pioneer', label: 'Regular pioneer', goal: 50 },
];

export function isPioneerRole(role: MinistryRole): boolean {
  return role !== 'publisher';
}

export function monthlyGoalForRole(role: MinistryRole): number {
  if (role === 'aux-pioneer-15') return 15;
  if (role === 'aux-pioneer-30') return 30;
  if (role === 'regular-pioneer') return 50;
  return 0;
}

export function todayISO(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentMonthKey(date = new Date()): string {
  return todayISO(date).slice(0, 7);
}

export function previousMonthKey(date = new Date()): string {
  const copy = new Date(date.getFullYear(), date.getMonth() - 1, 1);
  return currentMonthKey(copy);
}

export function monthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month) return monthKey;
  return new Date(year, month - 1, 1).toLocaleString('default', { month: 'long', year: 'numeric' });
}

export function daysInMonth(monthKey: string): number {
  const [year, month] = monthKey.split('-').map(Number);
  return new Date(year, month, 0).getDate();
}

export function remainingDaysInMonth(date = new Date()): number {
  return Math.max(1, daysInMonth(currentMonthKey(date)) - date.getDate() + 1);
}

export function isCreditCategory(category: ServiceLog['category']): boolean {
  return category !== 'public';
}

export function normalizeLog(log: ServiceLog): ServiceLog {
  return {
    ...log,
    placements: log.placements ?? '',
    videos: log.videos ?? 0,
    returnVisitsCount: log.returnVisitsCount ?? 0,
    notes: log.notes ?? '',
    category: log.category ?? 'public',
    hours: Number(log.hours) || 0,
  };
}

export function normalizeReturnVisit(rv: ReturnVisit): ReturnVisit {
  return {
    ...rv,
    publicationsPlaced: rv.publicationsPlaced ?? [],
    topicsDiscussed: rv.topicsDiscussed ?? [],
    nextTopicToDiscuss: rv.nextTopicToDiscuss ?? [],
    history: rv.history ?? [],
    studiedMonths: rv.studiedMonths ?? [],
    isBibleStudy: Boolean(rv.isBibleStudy),
    status: rv.status ?? 'active',
  };
}

export function preachingHours(logs: ServiceLog[]): number {
  return logs.filter((log) => !isCreditCategory(log.category)).reduce((sum, log) => sum + log.hours, 0);
}

export function rawCreditHours(logs: ServiceLog[]): number {
  return logs.filter((log) => isCreditCategory(log.category)).reduce((sum, log) => sum + log.hours, 0);
}

export function cappedCreditHours(logs: ServiceLog[]): number {
  return Math.min(CREDIT_HOUR_CAP, rawCreditHours(logs));
}

export function pioneerCountedHours(logs: ServiceLog[]): number {
  return preachingHours(logs) + cappedCreditHours(logs);
}

export function leftoverMinutesFromHours(hours: number): number {
  const totalMinutes = Math.round(hours * 60);
  return totalMinutes % 60;
}

export function wholeHoursFromHours(hours: number): number {
  return Math.floor(Math.round(hours * 60) / 60);
}

export function visitsThisMonth(returnVisits: ReturnVisit[], monthKey: string): number {
  return returnVisits.reduce((sum, rv) => {
    const count = (rv.history ?? []).filter((item) => item.date.startsWith(monthKey)).length;
    return sum + count;
  }, 0);
}

export function studiesThisMonth(returnVisits: ReturnVisit[], monthKey: string): number {
  return returnVisits.filter((rv) => {
    const studied = rv.studiedMonths ?? [];
    if (studied.includes(monthKey)) return true;
    return Boolean(rv.isBibleStudy) && (rv.history ?? []).some((item) => item.date.startsWith(monthKey));
  }).length;
}

export function sharedInMinistryForMonth(
  logs: ServiceLog[],
  monthKey: string,
  explicit?: boolean
): boolean {
  if (typeof explicit === 'boolean') return explicit;
  return logs.some((log) => log.date.startsWith(monthKey) && !isCreditCategory(log.category) && log.hours > 0);
}

export function lastVisitedSortValue(rv: ReturnVisit): number {
  if (!rv.lastVisited) return 0;
  const time = new Date(rv.lastVisited).getTime();
  return Number.isNaN(time) ? 0 : time;
}

export function isDueVisit(rv: ReturnVisit, now = new Date()): boolean {
  if (rv.status !== 'active') return false;
  if (rv.scheduledDate) {
    const scheduled = rv.scheduledDate.slice(0, 10);
    if (scheduled <= todayISO(now)) return true;
  }
  if (!rv.lastVisited) return true;
  const last = new Date(rv.lastVisited).getTime();
  if (Number.isNaN(last)) return true;
  const days = (now.getTime() - last) / (1000 * 60 * 60 * 24);
  return days >= 14;
}

export function daysSinceVisit(rv: ReturnVisit, now = new Date()): number | null {
  if (!rv.lastVisited) return null;
  const last = new Date(rv.lastVisited).getTime();
  if (Number.isNaN(last)) return null;
  return Math.max(0, Math.floor((now.getTime() - last) / (1000 * 60 * 60 * 24)));
}

export function buildMonthlyReportText(options: {
  monthKey: string;
  role: MinistryRole;
  logs: ServiceLog[];
  returnVisits: ReturnVisit[];
  sharedInMinistry?: boolean;
  remarks?: string;
  leftoverMinutes?: number;
}): string {
  const { monthKey, role, logs, returnVisits, remarks, leftoverMinutes } = options;
  const monthLogs = logs.filter((log) => log.date.startsWith(monthKey));
  const shared = sharedInMinistryForMonth(monthLogs, monthKey, options.sharedInMinistry);
  const studies = studiesThisMonth(returnVisits, monthKey);
  const hours = preachingHours(monthLogs);
  const credit = cappedCreditHours(monthLogs);

  const lines = [
    `Ministry Report - ${monthLabel(monthKey)}`,
    '-------------------------',
    `Shared in ministry: ${shared ? 'Yes' : 'No'}`,
    `Bible studies: ${studies}`,
  ];

  if (isPioneerRole(role)) {
    lines.push(`Hours: ${hours.toFixed(2)}`);
    lines.push(`Credit hours: ${credit.toFixed(2)}`);
    if (typeof leftoverMinutes === 'number' && leftoverMinutes > 0) {
      lines.push(`Leftover minutes: ${leftoverMinutes}`);
    }
    if (remarks?.trim()) {
      lines.push(`Remarks: ${remarks.trim()}`);
    }
  }

  lines.push('-------------------------');
  lines.push('Logged via MyTime App');
  return lines.join('\n');
}

export function serviceYearForDate(dateStr: string): number {
  const date = new Date(`${dateStr}T00:00:00`);
  const month = date.getMonth();
  const year = date.getFullYear();
  return month >= 8 ? year + 1 : year;
}

export function monthsRemainingInServiceYear(date = new Date()): number {
  const currentMonth = date.getMonth();
  if (currentMonth >= 8) return 12 - (currentMonth - 8);
  return Math.max(1, 8 - currentMonth);
}

export function lastTwelveMonthKeys(date = new Date()): string[] {
  const keys: string[] = [];
  for (let i = 11; i >= 0; i -= 1) {
    const copy = new Date(date.getFullYear(), date.getMonth() - i, 1);
    keys.push(currentMonthKey(copy));
  }
  return keys;
}
