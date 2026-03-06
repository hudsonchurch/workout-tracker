import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'csv-parse/sync';

export type WorkoutRow = {
  id?: string; // present for manual rows
  source: 'main' | 'manual';
  appVersion: string;
  routineName: string;
  exerciseName: string;
  exerciseType: string;
  weight: number;
  rep: number;
  duration: number;
  date: string; // ISO string
};

const WORKSPACE = process.env.WORKSPACE_DIR || path.resolve(process.cwd(), '..', '..');

function defaultCsvCandidates() {
  return [
    path.join(WORKSPACE, 'workout-tracker', 'data', 'workouts.csv'),
    path.join(WORKSPACE, 'workout-tracker', 'data', 'manual.csv'),
    path.join(WORKSPACE, 'vault/inbox/file_7---834304f7-e893-4536-9529-d3c607e51229.csv'),
  ];
}

export function getCsvPath() {
  if (process.env.WORKOUT_CSV_PATH) return process.env.WORKOUT_CSV_PATH;
  const candidates = defaultCsvCandidates();
  return candidates.find((p) => fs.existsSync(p)) || candidates[0];
}

function toNum(x: any): number {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

type CsvCache = {
  path: string;
  mtimeMs: number;
  records: any[];
};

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

function manualCsvPath() {
  return path.join(WORKSPACE, 'workout-tracker', 'data', 'manual.csv');
}

export function loadWorkouts(): WorkoutRow[] {
  const mainPath = getCsvPath();
  const manualPath = manualCsvPath();

  const mainRecords: any[] = loadCsv(mainPath);
  const manualRecords: any[] = mainPath === manualPath ? [] : loadCsv(manualPath);

  const records: any[] = [...mainRecords.map((r) => ({ ...r, __source: 'main' })), ...manualRecords.map((r) => ({ ...r, __source: 'manual' }))];

  // Header fields in this export have spaces; handle both.
  // Also: normalize exercise names (trim + collapse spaces) so filtering behaves.
  return records
    .map((r) => {
      const exerciseNameRaw = String(r['Exercise Name'] ?? r[' Exercise Name'] ?? '');
      const routineNameRaw = String(r['Routine Name'] ?? r[' Routine Name'] ?? '');
      const source = (r.__source === 'manual' || r['App Version'] === 'manual') ? 'manual' : 'main';
      const id = String(r['Id'] ?? r['ID'] ?? r['id'] ?? '').trim() || undefined;

      const exerciseName = exerciseNameRaw.trim().replace(/\s+/g, ' ');
      const routineName = routineNameRaw.trim().replace(/\s+/g, ' ');

      // These exports sometimes include non-workout trackers (bodyweight, calories, reading).
      // They are useful data, but they make “most recent workout” and exercise filters confusing.
      const exLower = exerciseName.toLowerCase();
      const routineLower = routineName.toLowerCase();
      const isMetaTracker =
        routineLower === 'weight' ||
        routineLower === 'read' ||
        exLower === 'weight' ||
        exLower === 'grams of protein' ||
        exLower === 'calories (10s)' ||
        exLower === 'read';
      if (isMetaTracker) return null;

      // Normalize exerciseType for known non-lifting activities that sometimes get exported incorrectly.
      // Key rule: "free" = freestyle swimming (duration-based), not strength/intelligence.
      let exerciseType = String(r['Exercise Type'] ?? r[' Exercise Type'] ?? '');
      const looksLikeSwim = exLower === 'free' || exLower.includes('swim') || routineLower.includes('swim');
      if (looksLikeSwim) exerciseType = 'DURATION_BASED';

      return {
        id,
        source,
        appVersion: String(r['App Version'] ?? r[' App Version'] ?? r['App Version '] ?? ''),
        routineName,
        exerciseName,
        exerciseType,
        weight: toNum(r['Weight'] ?? r[' Weight'] ?? 0),
        rep: toNum(r['Rep'] ?? r[' Rep'] ?? 0),
        duration: toNum(r['Duration'] ?? r[' Duration'] ?? 0),
        date: String(r['Date'] ?? r[' Date'] ?? '').trim(),
      } as WorkoutRow;
    })
    .filter((r): r is WorkoutRow => Boolean(r && r.exerciseName && r.date));
}

export type ExercisePR = {
  exerciseName: string;
  maxWeight: number;
  maxRepsAtMaxWeight: number;
  date: string;
  routineName: string;
};

export function computePRs(rows: WorkoutRow[]): ExercisePR[] {
  const byExercise = new Map<string, ExercisePR>();

  for (const r of rows) {
    // PRs are for lifting/strength only.
    if (String(r.exerciseType || '').toUpperCase() !== 'WEIGHT_BASED') continue;

    const exLower = String(r.exerciseName || '').toLowerCase().trim();
    const routineLower = String(r.routineName || '').toLowerCase().trim();

    // Guardrail: swim/free exports sometimes come through with bogus weight-based fields.
    if (exLower === 'free' || exLower.includes('swim') || routineLower.includes('swim')) continue;

    const key = r.exerciseName;
    const existing = byExercise.get(key);

    if (!existing || r.weight > existing.maxWeight || (r.weight === existing.maxWeight && r.rep > existing.maxRepsAtMaxWeight)) {
      byExercise.set(key, {
        exerciseName: r.exerciseName,
        maxWeight: r.weight,
        maxRepsAtMaxWeight: r.rep,
        date: r.date,
        routineName: r.routineName,
      });
    }
  }

  return Array.from(byExercise.values()).sort((a, b) => b.maxWeight - a.maxWeight);
}

export function listExercises(rows: WorkoutRow[]): string[] {
  const set = new Set<string>();
  for (const r of rows) set.add(r.exerciseName);
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function rowsForExercise(rows: WorkoutRow[], exerciseName: string): WorkoutRow[] {
  return rows
    .filter((r) => r.exerciseName.toLowerCase() === exerciseName.toLowerCase())
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}
