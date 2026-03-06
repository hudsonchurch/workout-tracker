import fs from 'node:fs';
import path from 'node:path';

export type WorkoutRowLike = {
  date: string;
  exerciseName: string;
};

const MUSCLE_GROUPS: Record<string, { label: string; recoveryHours: number }> = {
  chest: { label: 'Chest', recoveryHours: 60 },
  upper_chest: { label: 'Upper Chest', recoveryHours: 60 },
  front_delts: { label: 'Front Delts', recoveryHours: 48 },
  side_delts: { label: 'Side Delts', recoveryHours: 48 },
  biceps: { label: 'Biceps', recoveryHours: 36 },
  forearms: { label: 'Forearms', recoveryHours: 24 },
  quads: { label: 'Quads', recoveryHours: 72 },
  core: { label: 'Core', recoveryHours: 24 },
  upper_back: { label: 'Upper Back', recoveryHours: 60 },
  lats: { label: 'Lats', recoveryHours: 60 },
  traps: { label: 'Traps', recoveryHours: 36 },
  rear_delts: { label: 'Rear Delts', recoveryHours: 48 },
  triceps: { label: 'Triceps', recoveryHours: 36 },
  lower_back: { label: 'Lower Back', recoveryHours: 66 },
  glutes: { label: 'Glutes', recoveryHours: 72 },
  hamstrings: { label: 'Hamstrings', recoveryHours: 72 },
  calves: { label: 'Calves', recoveryHours: 48 },
};

export const MINI_MUSCLE_ORDER: string[] = [
  'chest',
  'upper_chest',
  'front_delts',
  'side_delts',
  'rear_delts',
  'triceps',
  'biceps',
  'forearms',
  'upper_back',
  'lats',
  'traps',
  'lower_back',
  'glutes',
  'hamstrings',
  'quads',
  'calves',
  'core',
];

export function loadExerciseMuscleMap(): Record<string, string[]> {
  const workspace = process.env.WORKSPACE_DIR || path.resolve(process.cwd(), '..', '..');
  const mapPath = path.join(workspace, 'workout-tracker', 'data', 'exercise-muscles.json');

  try {
    const raw = fs.readFileSync(mapPath, 'utf8');
    const json = JSON.parse(raw);
    return json.mapping || {};
  } catch {
    return {};
  }
}

export function computeMiniRecovery(rows: WorkoutRowLike[], exerciseMuscleMap: Record<string, string[]>) {
  const now = Date.now();

  const lastByMuscle = new Map<string, number>();

  for (const r of rows) {
    const ex = (r.exerciseName || '').trim();
    if (!ex) continue;

    const ts = new Date(r.date).getTime();
    if (!Number.isFinite(ts)) continue;

    const muscles = exerciseMuscleMap[ex] || exerciseMuscleMap[ex.trim()] || [];
    for (const m of muscles) {
      const prev = lastByMuscle.get(m);
      if (!prev || ts > prev) lastByMuscle.set(m, ts);
    }
  }

  const fatigueByMuscle: Record<string, number> = {};
  for (const [m, info] of Object.entries(MUSCLE_GROUPS)) {
    const lastTs = lastByMuscle.get(m);
    if (!lastTs) {
      fatigueByMuscle[m] = 0;
      continue;
    }

    const hoursSince = (now - lastTs) / 3600000;
    // Match main recovery page: nonlinear recovery curve so "yesterday" stays visibly fatigued.
    const ratio = Math.max(0, Math.min(1, hoursSince / info.recoveryHours));
    const recoveryPct = Math.min(100, Math.pow(ratio, 1.7) * 100);
    let fatigue = Math.max(0, 100 - recoveryPct);
    // Never show as perfect 0% if we’ve ever seen this muscle trained.
    if (Number.isFinite(lastTs)) fatigue = Math.max(10, fatigue);

    // Match main page muscle bias.
    const bias: Record<string, number> = {
      quads: 8,
      glutes: 8,
      hamstrings: 8,
      chest: 4,
      upper_chest: 4,
      upper_back: 4,
      lats: 4,
      forearms: 8,
    };
    fatigue = Math.max(0, Math.min(100, fatigue + (bias[m] || 0)));
    fatigueByMuscle[m] = Math.round(fatigue);
  }

  const values = MINI_MUSCLE_ORDER.map((m) => (fatigueByMuscle[m] ?? 0) / 100);

  const hot = Object.values(fatigueByMuscle).filter((f) => f >= 70).length;
  const warm = Object.values(fatigueByMuscle).filter((f) => f >= 35 && f < 70).length;

  return {
    values,
    hot,
    warm,
    fatigueByMuscle,
  };
}
