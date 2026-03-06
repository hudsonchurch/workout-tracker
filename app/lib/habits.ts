import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'csv-parse/sync';

export type HabitRow = {
  habit: string;
  date: string; // YYYY-MM-DD
  value: number;
  unit: string;
  memo: string;
  tag: string;
  habitType: string;
};

const WORKSPACE = process.env.WORKSPACE_DIR || path.resolve(process.cwd(), '..', '..');

function defaultHabitCsvCandidates() {
  return [
    path.join(WORKSPACE, 'workout-tracker', 'data', 'habits.csv'),
    path.join(WORKSPACE, 'workout-tracker', 'data', 'habit.csv'),
    path.join(WORKSPACE, 'vault/inbox/habits.csv'),
  ];
}

export function getHabitCsvPath() {
  if (process.env.HABIT_CSV_PATH) return process.env.HABIT_CSV_PATH;
  const candidates = defaultHabitCsvCandidates();
  return candidates.find((p) => fs.existsSync(p)) || candidates[0];
}

function toNum(x: any) {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

type CsvCache = { path: string; mtimeMs: number; records: any[] };
let CSV_CACHE: Record<string, CsvCache> = {};

function loadCsv(csvPath: string): any[] {
  if (!fs.existsSync(csvPath)) return [];
  const stat = fs.statSync(csvPath);
  const cached = CSV_CACHE[csvPath];
  if (cached && cached.mtimeMs === stat.mtimeMs) return cached.records;

  const raw = fs.readFileSync(csvPath, 'utf8');
  const records = parse(raw, { columns: true, skip_empty_lines: true, trim: true });
  CSV_CACHE[csvPath] = { path: csvPath, mtimeMs: stat.mtimeMs, records };
  return records;
}

export function loadHabits(): HabitRow[] {
  const p = getHabitCsvPath();
  const recs = loadCsv(p);

  return recs
    .map((r: any) => {
      const habit = String(r['Habit'] ?? r[' Habit'] ?? '').trim();
      const date = String(r['Date'] ?? r[' Date'] ?? '').trim();
      return {
        habit,
        date,
        value: toNum(r['Value'] ?? r[' Value'] ?? 0),
        unit: String(r['Unit'] ?? '').trim(),
        memo: String(r['Memo'] ?? '').trim(),
        tag: String(r['Tag'] ?? '').trim(),
        habitType: String(r['Habit Type'] ?? r['Habit Type '] ?? '').trim(),
      } as HabitRow;
    })
    .filter((r: HabitRow) => r.habit && r.date);
}

export function listHabits(rows: HabitRow[]): string[] {
  const set = new Set<string>();
  for (const r of rows) set.add(r.habit);
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function rowsForHabit(rows: HabitRow[], habit: string): HabitRow[] {
  return rows
    .filter((r) => r.habit.toLowerCase() === habit.toLowerCase())
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function habitDateSpan(rows: HabitRow[], habit?: string): { min?: string; max?: string } {
  const filtered = habit ? rowsForHabit(rows, habit) : rows;
  if (!filtered.length) return {};
  const dates = filtered.map((r) => r.date).filter(Boolean);
  const min = dates.slice().sort()[0];
  const max = dates.slice().sort().reverse()[0];
  return { min, max };
}

function toDay(d: Date) {
  return d.toLocaleDateString('en-CA'); // YYYY-MM-DD
}

export type HabitConsistencyDay = {
  day: string;
  done: boolean;
  value: number;
};

export function habitDailySeries(rows: HabitRow[], habit: string, start: string, end: string): HabitConsistencyDay[] {
  const hrows = rowsForHabit(rows, habit);

  // day -> last known value (we treat value > 0 as done)
  const byDay = new Map<string, number>();
  for (const r of hrows) {
    byDay.set(r.date, r.value || 0);
  }

  const out: HabitConsistencyDay[] = [];
  let cur = new Date(start + 'T00:00:00');
  const endD = new Date(end + 'T00:00:00');

  while (cur <= endD) {
    const day = toDay(cur);
    const v = byDay.get(day) ?? 0;
    out.push({ day, done: v > 0, value: v });
    cur = new Date(cur.getTime() + 24 * 3600 * 1000);
  }

  return out;
}

export function habitCompletionRate(rows: HabitRow[], habit: string, days: number): number {
  if (!days) return 0;
  const end = toDay(new Date());
  const start = toDay(new Date(Date.now() - (days - 1) * 24 * 3600 * 1000));
  const series = habitDailySeries(rows, habit, start, end);
  const done = series.filter((p) => p.done).length;
  return series.length ? done / series.length : 0;
}

export type DailyHabitCompletion = {
  day: string; // YYYY-MM-DD
  done: number;
  total: number;
  pct: number; // 0..1
};

export function dailyHabitCompletion(rows: HabitRow[]): DailyHabitCompletion[] {
  const habits = listHabits(rows);
  const total = habits.length;
  if (!total) return [];

  // Map day -> set of habits done (value > 0)
  const doneByDay = new Map<string, Set<string>>();

  for (const r of rows) {
    const day = r.date;
    if (!day) continue;
    const done = (r.value || 0) > 0;
    if (!done) continue;

    const set = doneByDay.get(day) || new Set<string>();
    set.add(r.habit);
    doneByDay.set(day, set);
  }

  // We only return days that had ANY record; caller should fill missing range days with 0.
  const days = Array.from(new Set(rows.map((r) => r.date))).sort((a, b) => (a < b ? -1 : 1));

  return days.map((day) => {
    const done = doneByDay.get(day)?.size || 0;
    const pct = total ? done / total : 0;
    return { day, done, total, pct };
  });
}

export function habitCalendarRange(allDays: DailyHabitCompletion[], startDay: string, endDay: string, totalHabits: number): DailyHabitCompletion[] {
  const byDay = new Map(allDays.map((d) => [d.day, d]));
  const out: DailyHabitCompletion[] = [];

  const start = new Date(startDay + 'T00:00:00');
  const end = new Date(endDay + 'T00:00:00');

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const day = d.toLocaleDateString('en-CA'); // YYYY-MM-DD
    const existing = byDay.get(day);
    if (existing) {
      out.push(existing);
    } else {
      out.push({ day, done: 0, total: totalHabits, pct: 0 });
    }
  }

  return out;
}
