import fs from 'node:fs';
import path from 'node:path';

const WORKSPACE = process.env.WORKSPACE_DIR || '/home/huddo/.openclaw/workspace';
const DATA_DIR = path.join(WORKSPACE, 'workout-tracker', 'data');
const MAP_PATH = path.join(DATA_DIR, 'exercise-muscles.json');

export type MuscleKey =
  | 'chest'
  | 'upper_chest'
  | 'front_delts'
  | 'side_delts'
  | 'rear_delts'
  | 'triceps'
  | 'biceps'
  | 'forearms'
  | 'upper_back'
  | 'lats'
  | 'traps'
  | 'lower_back'
  | 'core'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'calves'
  | 'cardio'
  | 'accessories';

export type ExerciseMuscleMapFile = {
  version: number;
  notes?: string;
  mapping: Record<string, MuscleKey[]>;
};

let CACHE: { mtimeMs: number; data: ExerciseMuscleMapFile } | null = null;

export function loadExerciseMuscleMap(): ExerciseMuscleMapFile {
  try {
    if (!fs.existsSync(MAP_PATH)) {
      return { version: 1, mapping: {} };
    }
    const stat = fs.statSync(MAP_PATH);
    if (CACHE && CACHE.mtimeMs === stat.mtimeMs) return CACHE.data;
    const raw = fs.readFileSync(MAP_PATH, 'utf8');
    const data = JSON.parse(raw);
    CACHE = { mtimeMs: stat.mtimeMs, data };
    return data;
  } catch {
    return { version: 1, mapping: {} };
  }
}

export function musclesForExercise(exerciseName: string): MuscleKey[] {
  const { mapping } = loadExerciseMuscleMap();
  const key = String(exerciseName || '').trim();
  return (mapping[key] || []) as MuscleKey[];
}
