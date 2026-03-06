import Link from 'next/link';
import { format } from 'date-fns';
import { computePRs, listExercises, loadWorkouts, rowsForExercise } from '../../lib/workouts';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

type Row = {
  exerciseName: string;
  totalSets: number;
  lastDate: string;
  maxWeight: number;
  maxRepsAtMaxWeight: number;
};

export default function ExercisesPage() {
  const rows = loadWorkouts();
  const exercises = listExercises(rows);
  const prs = computePRs(rows);
  const prByExercise = new Map(prs.map((p) => [p.exerciseName.toLowerCase(), p]));

  const summary: Row[] = exercises
    .map((name) => {
      const history = rowsForExercise(rows, name); // newest first
      const last = history[0];
      const pr = prByExercise.get(name.toLowerCase());
      return {
        exerciseName: name,
        totalSets: history.length,
        lastDate: last?.date || '',
        maxWeight: pr?.maxWeight || 0,
        maxRepsAtMaxWeight: pr?.maxRepsAtMaxWeight || 0,
      };
    })
    .sort((a, b) => b.totalSets - a.totalSets || a.exerciseName.localeCompare(b.exerciseName));

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Exercises</h1>
        <p className="page-subtitle">Sorted by total sets (most-trained first). Click any exercise to see your full history + charts.</p>
        <div style={{ marginTop: 10 }}>
          <Link className="btn btn-ghost btn-sm" href="/">← Back to dashboard</Link>
        </div>
      </div>

      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              <th>Exercise</th>
              <th style={{ textAlign: 'right' }}>Sets</th>
              <th>Last</th>
              <th style={{ textAlign: 'right' }}>Max</th>
            </tr>
          </thead>
          <tbody>
            {summary.map((r) => (
              <tr key={r.exerciseName}>
                <td>
                  <Link href={`/exercise/${encodeURIComponent(r.exerciseName)}`}>{r.exerciseName}</Link>
                </td>
                <td style={{ textAlign: 'right' }}><b>{r.totalSets}</b></td>
                <td style={{ whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>{r.lastDate ? format(new Date(r.lastDate), 'PP') : '—'}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  {r.maxWeight ? (
                    <>
                      <b>{r.maxWeight}</b> × <b>{r.maxRepsAtMaxWeight}</b>
                    </>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
