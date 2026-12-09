const WORKING_DAYS = new Set([1, 2, 3, 4, 5]); // Mon–Fri

export function workingDaysBetween(fromIso: string, toIso: string): number {
  const from = new Date(fromIso);
  const to = new Date(toIso);
  if (to <= from) return 0;

  let count = 0;
  const cursor = new Date(from);
  cursor.setHours(0, 0, 0, 0);
  const end = new Date(to);
  end.setHours(0, 0, 0, 0);

  while (cursor < end) {
    cursor.setDate(cursor.getDate() + 1);
    if (WORKING_DAYS.has(cursor.getDay())) count++;
  }
  return count;
}

export function calendarDaysBetween(fromIso: string, toIso: string): number {
  const ms = new Date(toIso).getTime() - new Date(fromIso).getTime();
  return Math.max(0, Math.floor(ms / (1000 * 60 * 60 * 24)));
}

export function isoDateString(date: Date): string {
  return date.toISOString().split('T')[0];
}

export function addWorkingDays(fromIso: string, days: number): string {
  const date = new Date(fromIso);
  let added = 0;
  while (added < days) {
    date.setDate(date.getDate() + 1);
    if (WORKING_DAYS.has(date.getDay())) added++;
  }
  return date.toISOString();
}

export function dayRangeBetween(fromIso: string, toIso: string): string[] {
  const dates: string[] = [];
  const cursor = new Date(fromIso);
  const end = new Date(toIso);
  cursor.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  while (cursor <= end) {
    dates.push(isoDateString(new Date(cursor)));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}
