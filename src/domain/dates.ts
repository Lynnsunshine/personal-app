function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatLocalDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function getLocalWeekRange(date: Date): { start: string; end: string } {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const daysSinceMonday = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - daysSinceMonday);

  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  return { start: formatLocalDate(start), end: formatLocalDate(end) };
}

export function countSessionsThisWeek<T extends { date: string }>(sessions: T[], today: Date): number {
  const { start, end } = getLocalWeekRange(today);
  return sessions.filter((session) => session.date >= start && session.date <= end).length;
}
