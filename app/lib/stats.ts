import { formatISO, startOfWeek } from 'date-fns';
import type { WorkoutRow } from './workouts';

export type Metric = 'maxWeight' | 'totalReps' | 'totalVolume' | 'est1RM';

export function calcVolume(r: WorkoutRow) {
  return (r.weight || 0) * (r.rep || 0);
}

// Epley 1RM estimate
export function est1RM(weight: number, reps: number) {
  if (!weight || !reps) return 0;
  return weight * (1 + reps / 30);
}

export function weekKey(dateIso: string, weekStartsOn: 0 | 1 = 1) {
  const d = new Date(dateIso);
  const wk = startOfWeek(d, { weekStartsOn });
  return formatISO(wk, { representation: 'date' });
}

export type WeeklySummary = {
  weekStart: string; // YYYY-MM-DD
  totalSets: number;
  totalReps: number;
  totalVolume: number;
  maxWeight: number;
};

export function weeklySeries(rows: WorkoutRow[], metric: 'totalVolume' | 'totalSets' | 'totalReps' | 'maxWeight' = 'totalVolume') {
  const weeks = weeklySummaries(rows, 1).slice().reverse(); // oldest -> newest
  return weeks.map((w) => ({ x: w.weekStart, y: (w as any)[metric] as number }));
}

export function weeklySummaries(rows: WorkoutRow[], weekStartsOn: 0 | 1 = 1): WeeklySummary[] {
  const map = new Map<string, WeeklySummary>();

  for (const r of rows) {
    const k = weekKey(r.date, weekStartsOn);
    const cur = map.get(k) || {
      weekStart: k,
      totalSets: 0,
      totalReps: 0,
      totalVolume: 0,
      maxWeight: 0,
    };

    cur.totalSets += 1;
    cur.totalReps += r.rep || 0;
    cur.totalVolume += calcVolume(r);
    cur.maxWeight = Math.max(cur.maxWeight, r.weight || 0);

    map.set(k, cur);
  }

  return Array.from(map.values()).sort((a, b) => (a.weekStart < b.weekStart ? 1 : -1));
}

export function seriesForExercise(rows: WorkoutRow[], metric: Metric) {
  // Rows should be filtered to ONE exercise.
  // We aggregate to a per-workout (per-day) level so warmup sets don't make the graph look noisy.
  //
  // If you ever want per-set graphs later, we can add a separate function.

  const sorted = rows.slice().sort((a, b) => (a.date < b.date ? -1 : 1)); // oldest -> newest

  type Agg = {
    x: string; // YYYY-MM-DD
    totalReps: number;
    totalVolume: number;
    maxWeight: number;
    bestEst1RM: number;
  };

  const byDay = new Map<string, Agg>();

  for (const r of sorted) {
    const day = formatISO(new Date(r.date), { representation: 'date' });
    const cur = byDay.get(day) || {
      x: day,
      totalReps: 0,
      totalVolume: 0,
      maxWeight: 0,
      bestEst1RM: 0,
    };

    cur.totalReps += r.rep || 0;
    cur.totalVolume += calcVolume(r);
    cur.maxWeight = Math.max(cur.maxWeight, r.weight || 0);
    cur.bestEst1RM = Math.max(cur.bestEst1RM, est1RM(r.weight || 0, r.rep || 0));

    byDay.set(day, cur);
  }

  const agg = Array.from(byDay.values()).sort((a, b) => (a.x < b.x ? -1 : 1));

  return agg.map((d) => {
    let y = 0;
    if (metric === 'maxWeight') y = d.maxWeight;
    if (metric === 'totalReps') y = d.totalReps;
    if (metric === 'totalVolume') y = d.totalVolume;
    if (metric === 'est1RM') y = d.bestEst1RM;
    return { x: d.x, y };
  });
}
