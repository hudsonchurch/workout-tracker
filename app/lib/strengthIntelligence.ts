import type { WorkoutRow } from './workouts';
import { est1RM } from './stats';

// --- Coefficients (from your script) ---
export function wilksCoeffMale(bwKg: number) {
  const a = -216.0475144,
    b = 16.2606339,
    c = -0.002388645,
    d = -0.00113732,
    e = 7.01863e-6,
    f = -1.291e-8;
  const denom = a + b * bwKg + c * bwKg ** 2 + d * bwKg ** 3 + e * bwKg ** 4 + f * bwKg ** 5;
  return 600 / Math.max(denom, 1);
}

export function dotsCoeffMale(bwKg: number) {
  const a = -307.75076,
    b = 24.990756,
    c = -0.1745485,
    d = 0.0005721,
    e = -0.0000009991;
  const denom = a + b * bwKg + c * bwKg ** 2 + d * bwKg ** 3 + e * bwKg ** 4;
  return 500 / Math.max(denom, 1);
}

export function allometricScore(liftKg: number, bwKg: number) {
  return liftKg / Math.pow(bwKg, 2 / 3);
}

export function linearRegression(points: { x: number; y: number }[]) {
  const n = points.length;
  if (n < 2) return { slope: 0, intercept: points[0]?.y ?? 0, r2: 0 };
  const mx = points.reduce((s, p) => s + p.x, 0) / n;
  const my = points.reduce((s, p) => s + p.y, 0) / n;
  let num = 0,
    den = 0;
  for (const p of points) {
    num += (p.x - mx) * (p.y - my);
    den += (p.x - mx) ** 2;
  }
  const slope = den ? num / den : 0;
  const intercept = my - slope * mx;

  // r2
  let ssTot = 0,
    ssRes = 0;
  for (const p of points) {
    const yhat = slope * p.x + intercept;
    ssTot += (p.y - my) ** 2;
    ssRes += (p.y - yhat) ** 2;
  }
  const r2 = ssTot ? 1 - ssRes / ssTot : 0;

  return { slope, intercept, r2 };
}

export type BodyPoint = { x: string; y: number };

export type WeeklyExercisePoint = {
  week: string; // YYYY-MM-DD (week start Monday)
  peakE1RM: number;
  avgE1RM: number;
  totalVolume: number;
  setCount: number;
};

function weekStartISO(iso: string): string {
  const d = new Date(iso);
  const day = (d.getDay() + 6) % 7; // Mon=0
  const monday = new Date(d);
  monday.setDate(d.getDate() - day);
  monday.setHours(0, 0, 0, 0);
  return monday.toISOString().slice(0, 10);
}

export function weeklySeriesForExercise(rows: WorkoutRow[], exerciseName: string): WeeklyExercisePoint[] {
  const ex = exerciseName.toLowerCase();
  const only = rows.filter((r) => r.exerciseName.toLowerCase() === ex && String(r.exerciseType || '').toUpperCase() === 'WEIGHT_BASED');

  const map = new Map<string, { week: string; e1rms: number[]; totalVolume: number; setCount: number }>();
  for (const r of only) {
    const week = weekStartISO(r.date);
    const cur = map.get(week) || { week, e1rms: [], totalVolume: 0, setCount: 0 };
    const vol = (r.weight || 0) * (r.rep || 0);
    const e = est1RM(r.weight || 0, r.rep || 0);
    cur.totalVolume += vol;
    cur.setCount += 1;
    if (e > 0) cur.e1rms.push(e);
    map.set(week, cur);
  }

  const weeks = Array.from(map.values()).sort((a, b) => (a.week < b.week ? -1 : 1));
  return weeks.map((w) => {
    const peak = w.e1rms.length ? Math.max(...w.e1rms) : 0;
    const avg = w.e1rms.length ? w.e1rms.reduce((s, x) => s + x, 0) / w.e1rms.length : 0;
    return { week: w.week, peakE1RM: peak, avgE1RM: avg, totalVolume: w.totalVolume, setCount: w.setCount };
  });
}

export function weeklyBodyweight(body: BodyPoint[]): { week: string; avg: number }[] {
  const map = new Map<string, { week: string; sum: number; n: number }>();
  for (const p of body) {
    const week = weekStartISO(p.x);
    const cur = map.get(week) || { week, sum: 0, n: 0 };
    cur.sum += p.y;
    cur.n += 1;
    map.set(week, cur);
  }
  return Array.from(map.values())
    .map((x) => ({ week: x.week, avg: x.n ? x.sum / x.n : 0 }))
    .sort((a, b) => (a.week < b.week ? -1 : 1));
}

export function bodyweightOnWeek(bodyWeekly: { week: string; avg: number }[], week: string): number {
  if (!bodyWeekly.length) return 0;
  const m = new Map(bodyWeekly.map((b) => [b.week, b.avg]));
  if (m.has(week)) return m.get(week) || 0;
  // fallback: nearest previous
  const weeks = bodyWeekly.map((b) => b.week).sort();
  let prev = weeks[0];
  for (const w of weeks) {
    if (w <= week) prev = w;
    else break;
  }
  return m.get(prev) || 0;
}

export type ExerciseScoreRow = {
  exerciseName: string;
  lastWeek: string;
  lastPeakE1RM: number;
  bwLb: number;
  relStrength: number;
  dots: number;
  wilks: number;
  allometric: number;
  trendPerWeek: number;
  trendR2: number;
  effLbPerLb: number;
  pred4w: number;
  pred8w: number;
};

export function strengthSnapshotAll(rows: WorkoutRow[], body: BodyPoint[], opts?: { trendWeeks?: number }) {
  const trendWeeks = opts?.trendWeeks ?? 8;

  const exercises = Array.from(new Set(rows.map((r) => r.exerciseName))).sort((a, b) => a.localeCompare(b));
  const bwWeekly = weeklyBodyweight(body);

  const out: ExerciseScoreRow[] = [];

  for (const ex of exercises) {
    const ws = weeklySeriesForExercise(rows, ex);
    if (!ws.length) continue;
    const last = ws[ws.length - 1];
    const lastPeak = last.peakE1RM;

    const bw = bodyweightOnWeek(bwWeekly, last.week);
    const bwKg = bw ? bw * 0.45359237 : 0;
    const liftKg = lastPeak ? lastPeak * 0.45359237 : 0;

    const relStrength = bw ? lastPeak / bw : 0;
    const dots = bwKg ? liftKg * dotsCoeffMale(bwKg) : 0;
    const wilks = bwKg ? liftKg * wilksCoeffMale(bwKg) : 0;
    const allo = bwKg ? allometricScore(liftKg, bwKg) : 0;

    const recent = ws.slice(-trendWeeks);
    const pts = recent.map((p, i) => ({ x: i, y: p.peakE1RM }));
    const lr = linearRegression(pts);

    // predictions
    const pred4w = lastPeak + lr.slope * 4;
    const pred8w = lastPeak + lr.slope * 8;

    // efficiency over same window
    const firstWk = recent[0]?.week;
    const lastWk = recent[recent.length - 1]?.week;
    const bwStart = firstWk ? bodyweightOnWeek(bwWeekly, firstWk) : 0;
    const bwEnd = lastWk ? bodyweightOnWeek(bwWeekly, lastWk) : 0;
    const dBw = bwEnd - bwStart;
    const dStr = recent[recent.length - 1].peakE1RM - recent[0].peakE1RM;
    const eff = dBw ? dStr / dBw : 0;

    out.push({
      exerciseName: ex,
      lastWeek: last.week,
      lastPeakE1RM: lastPeak,
      bwLb: bw,
      relStrength,
      dots,
      wilks,
      allometric: allo,
      trendPerWeek: lr.slope,
      trendR2: lr.r2,
      effLbPerLb: eff,
      pred4w,
      pred8w,
    });
  }

  return out;
}
