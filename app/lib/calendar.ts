import { formatISO } from 'date-fns';
import type { WorkoutRow } from './workouts';

export type DailyTraining = {
  day: string; // YYYY-MM-DD
  totalVolume: number;
  totalSets: number;
  totalReps: number;
};

export function dailyTraining(rows: WorkoutRow[]): DailyTraining[] {
  const map = new Map<string, DailyTraining>();

  for (const r of rows) {
    const day = formatISO(new Date(r.date), { representation: 'date' });
    const cur = map.get(day) || { day, totalVolume: 0, totalSets: 0, totalReps: 0 };
    cur.totalSets += 1;
    cur.totalReps += r.rep || 0;
    cur.totalVolume += (r.weight || 0) * (r.rep || 0);
    map.set(day, cur);
  }

  return Array.from(map.values()).sort((a, b) => (a.day < b.day ? -1 : 1));
}

export function calendarRange(allDays: DailyTraining[], startDay: string, endDay: string): DailyTraining[] {
  // inclusive range, fills missing days with zeros
  const byDay = new Map(allDays.map((d) => [d.day, d]));

  const out: DailyTraining[] = [];
  const start = new Date(startDay + 'T00:00:00');
  const end = new Date(endDay + 'T00:00:00');

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const day = formatISO(d, { representation: 'date' });
    out.push(byDay.get(day) || { day, totalVolume: 0, totalSets: 0, totalReps: 0 });
  }

  return out;
}
