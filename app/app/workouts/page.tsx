import Link from 'next/link';
import { format } from 'date-fns';
import ExerciseTableClient from '../../components/ExerciseTableClient';
import type { ExerciseSummary } from '../../components/ExerciseTableClient';
import NextWorkoutClient from '../../components/NextWorkoutClient';

type CatDates = Record<string, string | null>;
import { getCsvPath, listExercises, loadWorkouts, rowsForExercise } from '../../lib/workouts';
import { computePRs } from '../../lib/prs';
import { est1RM, seriesForExercise } from '../../lib/stats';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function pickTodaysTarget(exercises: string[]) {
  const d = new Date();
  const seed = Number(String(d.getFullYear()) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'));
  const idx = exercises.length ? seed % exercises.length : 0;
  return exercises[idx] || '';
}

export default function WorkoutsPage() {
  const rows = loadWorkouts();
  const prs = computePRs(rows);
  const exercises = listExercises(rows);

  const uniqueExercises = exercises.length;
  const csvPath = getCsvPath();

  const mostRecent = rows.map((r) => r.date).sort((a, b) => (a < b ? 1 : -1))[0];
  const recent = rows
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 20);

  function categoryForExerciseBro(history: ReturnType<typeof rowsForExercise>): ExerciseSummary['categoryBro'] {
    const counts = new Map<string, number>();
    for (const r of history) {
      const k = (r.routineName || '').toLowerCase().trim();
      counts.set(k, (counts.get(k) || 0) + 1);
    }
    const top = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || '';

    if (top.includes('leg')) return 'legs';
    if (top.includes('arm')) return 'arms';
    if (top.includes('back') || top.includes('chest')) return 'chest_back';
    return 'accessories';
  }

  function categoryForExercisePpl(history: ReturnType<typeof rowsForExercise>): ExerciseSummary['categoryPpl'] {
    const bro = categoryForExerciseBro(history);
    if (bro === 'legs') return 'legs';
    if (bro === 'accessories') return 'accessories';

    const joined = history.map((r) => (r.exerciseName || '').toLowerCase()).join(' | ');

    if (/(row|pull|lat|curl|rear delt|shrug)/.test(joined)) return 'pull';
    if (/(bench|press|fly|push up|dip|tri|tricep|shoulder press|incline)/.test(joined)) return 'push';

    return 'pull';
  }

  const prByExercise = new Map(prs.maxWeight.map((p) => [p.exerciseName.toLowerCase(), p]));

  const summaries: ExerciseSummary[] = exercises.map((name) => {
    const history = rowsForExercise(rows, name); // newest first
    const last = history[0];
    const pr = prByExercise.get(name.toLowerCase());

    let maxVolume = 0;
    let best1rm = 0;
    for (const r of history) {
      const vol = (r.weight || 0) * (r.rep || 0);
      if (vol > maxVolume) maxVolume = vol;
      const one = est1RM(r.weight || 0, r.rep || 0);
      if (one > best1rm) best1rm = one;
    }

    const trimmed = history.slice().sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-200);

    return {
      exerciseName: name,
      categoryBro: categoryForExerciseBro(history),
      categoryPpl: categoryForExercisePpl(history),
      totalSets: history.length,
      lastDate: last?.date || '',
      maxWeight: pr?.weight || 0,
      maxRepsAtMaxWeight: pr?.reps || 0,
      maxVolume,
      bestEst1RM: best1rm,
      series: {
        maxWeight: seriesForExercise(trimmed, 'maxWeight'),
        totalReps: seriesForExercise(trimmed, 'totalReps'),
        totalVolume: seriesForExercise(trimmed, 'totalVolume'),
        est1RM: seriesForExercise(trimmed, 'est1RM'),
      },
    };
  });

  const target = pickTodaysTarget(exercises);

  const broCatLast: CatDates = { chest_back: null, arms: null, legs: null, accessories: null };
  const pplCatLast: CatDates = { push: null, pull: null, legs: null, accessories: null };
  for (const s of summaries) {
    const d = s.lastDate || null;
    if (d) {
      const b = s.categoryBro;
      if (!broCatLast[b] || (broCatLast[b] as string) < d) broCatLast[b] = d;
      const p = s.categoryPpl;
      if (!pplCatLast[p] || (pplCatLast[p] as string) < d) pplCatLast[p] = d;
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ marginBottom: 12 }}>
        <Link className="btn btn-ghost btn-sm" href="/">← Back</Link>
      </div>

      <div className="page-header">
        <h1 className="page-title">Workouts</h1>
        <p className="page-subtitle">Your lift history + progress — this page is the raw workout stuff.</p>
      </div>

      <div className="grid grid-3" style={{ marginBottom: 18 }}>
        <div className="card" style={{ padding: 12, background: 'var(--surface-2)' }}>
          <div className="stat-label">Last workout</div>
          <div style={{ marginTop: 6, fontSize: 14, fontWeight: 900 }}>{recent[0] ? format(new Date(recent[0].date), 'PPp') : '—'}</div>
          <div style={{ marginTop: 6, color: 'var(--text-secondary)', fontSize: 13 }}>{recent[0]?.routineName ? <b>{recent[0].routineName}</b> : '—'}</div>
        </div>

        <div className="card" style={{ padding: 12, background: 'var(--surface-2)' }}>
          <div className="stat-label">Most recent set</div>
          <div style={{ marginTop: 6, fontSize: 13, fontWeight: 800 }}>{mostRecent || '—'}</div>
        </div>

        <div className="card" style={{ padding: 12, background: 'var(--surface-2)' }}>
          <div className="stat-label">Today’s target lift</div>
          <div style={{ marginTop: 6, fontSize: 13, fontWeight: 900 }}>{target || '—'}</div>
          <div style={{ marginTop: 10 }}>
            {target ? (
              <Link className="btn btn-secondary btn-sm" href={`/exercise/${encodeURIComponent(target)}`}>View</Link>
            ) : null}
          </div>
        </div>
      </div>

      <div className="grid grid-1" style={{ marginBottom: 18 }}>
        <NextWorkoutClient lastRoutineName={recent[0]?.routineName || ''} broCatLast={broCatLast} pplCatLast={pplCatLast} />
      </div>

      <ExerciseTableClient items={summaries} />

      <h2 id="recent" style={{ marginTop: 26, marginBottom: 10 }}>Recent activity</h2>
      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              <th>When</th>
              <th>Exercise</th>
              <th>Routine</th>
              <th style={{ textAlign: 'right' }}>Set</th>
            </tr>
          </thead>
          <tbody>
            {recent.map((r, idx) => (
              <tr key={idx}>
                <td style={{ whiteSpace: 'nowrap' }}>{format(new Date(r.date), 'PPpp')}</td>
                <td>
                  <Link href={`/exercise/${encodeURIComponent(r.exerciseName)}`}>{r.exerciseName}</Link>
                </td>
                <td style={{ color: 'var(--text-secondary)' }}>{r.routineName}</td>
                <td style={{ textAlign: 'right' }}>
                  <b>{r.rep}</b> × <b>{r.weight}</b>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 id="prs" style={{ marginTop: 22, marginBottom: 10 }}>PRs</h2>
      <div className="grid grid-4">
        {[
          { key: 'maxWeight', title: 'Max Weight' },
          { key: 'bestEst1RM', title: 'Best Est. 1RM' },
          { key: 'bestVolume', title: 'Best Volume (w×r)' },
          { key: 'maxRepsAtWeight', title: 'Max Reps' },
        ].map((card) => {
          const list = (prs as any)[card.key] as any[];
          const top = list?.[0];
          return (
            <div key={card.key} className="card card-hover">
              <div className="stat-label">{card.title}</div>
              {top ? (
                <>
                  <div style={{ marginTop: 10, fontSize: 16, fontWeight: 800 }}>{top.exerciseName}</div>
                  <div style={{ marginTop: 6, color: 'var(--text-secondary)' }}>
                    {card.key === 'maxRepsAtWeight' ? `${top.reps} reps @ ${top.weight} lbs` : `${Math.round(top.value)} (${top.reps}×${top.weight})`}
                  </div>
                  <div style={{ marginTop: 12 }}>
                    <Link className="btn btn-secondary btn-sm" href={`/exercise/${encodeURIComponent(top.exerciseName)}`}>View</Link>
                  </div>
                </>
              ) : (
                <div style={{ marginTop: 10, color: 'var(--text-secondary)' }}>—</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
