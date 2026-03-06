import type { WorkoutRow } from './workouts';
import { calcVolume, est1RM } from './stats';

export type PRType = 'maxWeight' | 'bestVolume' | 'bestEst1RM' | 'maxRepsAtWeight';

export type ExercisePR = {
  exerciseName: string;
  prType: PRType;
  weight: number;
  reps: number;
  value: number; // metric value (e.g. lbs, volume, est1rm, reps)
  date: string;
  routineName: string;
};

function better(a: ExercisePR, b: ExercisePR) {
  // return true if b beats a
  if (b.value > a.value) return true;
  if (b.value < a.value) return false;
  // tie-breaker: higher weight, then higher reps
  if (b.weight > a.weight) return true;
  if (b.weight < a.weight) return false;
  return b.reps > a.reps;
}

export function computePRs(rows: WorkoutRow[]): Record<PRType, ExercisePR[]> {
  const types: PRType[] = ['maxWeight', 'bestVolume', 'bestEst1RM', 'maxRepsAtWeight'];
  const maps = Object.fromEntries(types.map((t) => [t, new Map<string, ExercisePR>()])) as Record<PRType, Map<string, ExercisePR>>;

  for (const r of rows) {
    // PRs are for lifting/strength only.
    if (String(r.exerciseType || '').toUpperCase() !== 'WEIGHT_BASED') continue;

    // Guardrail: swim/free exports sometimes come through with bogus weight/reps.
    const exLower = String(r.exerciseName || '').toLowerCase().trim();
    const routineLower = String(r.routineName || '').toLowerCase().trim();
    if (exLower === 'free' || exLower.includes('swim') || routineLower.includes('swim')) continue;

    const ex = r.exerciseName;

    const candidates: ExercisePR[] = [
      {
        exerciseName: ex,
        prType: 'maxWeight',
        weight: r.weight,
        reps: r.rep,
        value: r.weight,
        date: r.date,
        routineName: r.routineName,
      },
      {
        exerciseName: ex,
        prType: 'bestVolume',
        weight: r.weight,
        reps: r.rep,
        value: calcVolume(r),
        date: r.date,
        routineName: r.routineName,
      },
      {
        exerciseName: ex,
        prType: 'bestEst1RM',
        weight: r.weight,
        reps: r.rep,
        value: est1RM(r.weight, r.rep),
        date: r.date,
        routineName: r.routineName,
      },
      {
        exerciseName: ex,
        prType: 'maxRepsAtWeight',
        weight: r.weight,
        reps: r.rep,
        value: r.rep,
        date: r.date,
        routineName: r.routineName,
      },
    ];

    for (const c of candidates) {
      const map = maps[c.prType];
      const cur = map.get(ex);
      if (!cur || better(cur, c)) map.set(ex, c);
    }
  }

  const out = {} as Record<PRType, ExercisePR[]>;
  for (const t of types) {
    out[t] = Array.from(maps[t].values()).sort((a, b) => b.value - a.value);
  }
  return out;
}
