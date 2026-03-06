import Link from 'next/link';
import fs from 'fs';
import path from 'path';
import MuscleRecoveryHeatmap from '../../components/MuscleRecoveryHeatmap';
import { loadWorkouts } from '../../lib/workouts';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default function RecoveryPage() {
  const rows = loadWorkouts();

  const workspace = process.env.WORKSPACE_DIR || path.resolve(process.cwd(), '..', '..');
  const mapPath = path.join(workspace, 'workout-tracker', 'data', 'exercise-muscles.json');
  let exerciseMuscleMap: Record<string, string[]> = {};
  try {
    const raw = fs.readFileSync(mapPath, 'utf8');
    const json = JSON.parse(raw);
    exerciseMuscleMap = json.mapping || {};
  } catch {
    exerciseMuscleMap = {};
  }

  return (
    <div>
      <div style={{ padding: '16px 24px' }}>
        <Link className="btn btn-ghost btn-sm" href="/">← Back</Link>
      </div>
      <MuscleRecoveryHeatmap workoutRows={rows} exerciseMuscleMap={exerciseMuscleMap} />
    </div>
  );
}
