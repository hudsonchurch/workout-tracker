import { formatISO } from 'date-fns';
import type { WorkoutRow } from './workouts';
import { est1RM } from './stats';

export type WeeklyExercisePoint = {
  week: string; // ISO week start date (YYYY-MM-DD)
  peakE1RM: number;
  avgE1RM: number;
  totalVolume: number;
  setCount: number;
  sessionCount: number;
};

function weekStartISO(dateIso: string): string {
  // ISO week starts Monday.
  const d = new Date(dateIso);
  // shift to Monday
  const day = (d.getDay() + 6) % 7; // Mon=0
  const monday = new Date(d);
  monday.setDate(d.getDate() - day);
  monday.setHours(0, 0, 0, 0);
  return formatISO(monday, { representation: 'date' });
}

export function weeklySeriesForExercise(rows: WorkoutRow[], exerciseName: string): WeeklyExercisePoint[] {
  const ex = exerciseName.toLowerCase();
  const only = rows.filter((r) => r.exerciseName.toLowerCase() === ex);

  // sessionCount approximation: unique (date yyyy-mm-dd + routineName)
  const map = new Map<string, {
    week: string;
    e1rms: number[];
    totalVolume: number;
    setCount: number;
    sessions: Set<string>;
  }>();

  for (const r of only) {
    const wk = weekStartISO(r.date);
    const cur = map.get(wk) || { week: wk, e1rms: [], totalVolume: 0, setCount: 0, sessions: new Set<string>() };
    const vol = (r.weight || 0) * (r.rep || 0);
    const e = est1RM(r.weight || 0, r.rep || 0);

    cur.totalVolume += vol;
    cur.setCount += 1;
    if (e > 0) cur.e1rms.push(e);

    const day = r.date.slice(0, 10);
    cur.sessions.add(`${day}::${(r.routineName || '').toLowerCase()}`);

    map.set(wk, cur);
  }

  const weeks = Array.from(map.values()).sort((a, b) => (a.week < b.week ? -1 : 1));

  return weeks.map((w) => {
    const peak = w.e1rms.length ? Math.max(...w.e1rms) : 0;
    const avg = w.e1rms.length ? w.e1rms.reduce((s, x) => s + x, 0) / w.e1rms.length : 0;
    return {
      week: w.week,
      peakE1RM: peak,
      avgE1RM: avg,
      totalVolume: w.totalVolume,
      setCount: w.setCount,
      sessionCount: w.sessions.size,
    };
  });
}

export function pearson(x: number[], y: number[]): number {
  if (x.length !== y.length || x.length < 2) return 0;
  const n = x.length;
  const mx = x.reduce((s, v) => s + v, 0) / n;
  const my = y.reduce((s, v) => s + v, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const a = x[i] - mx;
    const b = y[i] - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  const den = Math.sqrt(dx * dy);
  return den ? num / den : 0;
}

export type Relationship = {
  otherExercise: string;
  metric: 'peakE1RM' | 'avgE1RM' | 'totalVolume';
  r: number;
  lagWeeks: number; // 0..maxLag
  overlappingWeeks: number;
};

function alignWeeks(a: WeeklyExercisePoint[], b: WeeklyExercisePoint[]) {
  const am = new Map(a.map((p) => [p.week, p]));
  const bm = new Map(b.map((p) => [p.week, p]));
  const weeks = Array.from(new Set([...am.keys(), ...bm.keys()])).sort();
  return { am, bm, weeks };
}

export function bestLaggedCorrelation(
  a: WeeklyExercisePoint[],
  b: WeeklyExercisePoint[],
  metric: 'peakE1RM' | 'avgE1RM' | 'totalVolume',
  maxLagWeeks = 6
): { r: number; lagWeeks: number; n: number } {
  const { am, bm, weeks } = alignWeeks(a, b);

  let best = { r: 0, lagWeeks: 0, n: 0 };

  for (let lag = 0; lag <= maxLagWeeks; lag++) {
    const xs: number[] = [];
    const ys: number[] = [];

    for (let i = 0; i < weeks.length; i++) {
      const wkA = weeks[i];
      const wkB = weeks[i + lag];
      if (!wkB) continue;
      const pa = am.get(wkA);
      const pb = bm.get(wkB);
      if (!pa || !pb) continue;
      const xa = (pa as any)[metric] as number;
      const yb = (pb as any)[metric] as number;
      if (!Number.isFinite(xa) || !Number.isFinite(yb)) continue;
      xs.push(xa);
      ys.push(yb);
    }

    const r = pearson(xs, ys);
    if (xs.length >= 2 && Math.abs(r) > Math.abs(best.r)) {
      best = { r, lagWeeks: lag, n: xs.length };
    }
  }

  return best;
}

export function relatedExercises(
  rows: WorkoutRow[],
  baseExercise: string,
  opts?: { metric?: 'peakE1RM' | 'avgE1RM' | 'totalVolume'; maxLagWeeks?: number; minWeeks?: number; minAbsR?: number; limit?: number }
): Relationship[] {
  const metric = opts?.metric || 'peakE1RM';
  const maxLagWeeks = opts?.maxLagWeeks ?? 6;
  const minWeeks = opts?.minWeeks ?? 10;
  const minAbsR = opts?.minAbsR ?? 0.5;
  const limit = opts?.limit ?? 8;

  const exercises = Array.from(new Set(rows.map((r) => r.exerciseName))).sort((a, b) => a.localeCompare(b));
  const baseSeries = weeklySeriesForExercise(rows, baseExercise);

  const out: Relationship[] = [];

  for (const ex of exercises) {
    if (ex.toLowerCase() === baseExercise.toLowerCase()) continue;
    const s = weeklySeriesForExercise(rows, ex);
    const best = bestLaggedCorrelation(baseSeries, s, metric, maxLagWeeks);
    if (best.n < minWeeks) continue;
    if (Math.abs(best.r) < minAbsR) continue;

    out.push({ otherExercise: ex, metric, r: best.r, lagWeeks: best.lagWeeks, overlappingWeeks: best.n });
  }

  return out
    .sort((a, b) => Math.abs(b.r) - Math.abs(a.r))
    .slice(0, limit);
}
