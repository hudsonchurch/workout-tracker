import Link from 'next/link';
import { format } from 'date-fns';
import AddSetClient from '../../../components/AddSetClient';
import DeleteSetButton from '../../../components/DeleteSetButton';
import ExerciseProgressClient from '../../../components/ExerciseProgressClient';
import { loadWorkouts, rowsForExercise } from '../../../lib/workouts';
import { seriesForExercise } from '../../../lib/stats';
import { relatedExercises } from '../../../lib/relationships';

export default async function ExercisePage({ params }: { params: Promise<{ name: string }> }) {
  const { name: raw } = await params;
  const name = decodeURIComponent(raw);

  const rows = loadWorkouts();
  const history = rowsForExercise(rows, name);

  const bestByWeight = history.reduce(
    (acc, r) => {
      if (!acc || r.weight > acc.weight || (r.weight === acc.weight && r.rep > acc.rep)) return r;
      return acc;
    },
    null as any
  );

  const last = history[0];
  const totalSets = history.length;
  const first = history.slice().sort((a, b) => (a.date < b.date ? -1 : 1))[0];

  const seriesMaxWeight = seriesForExercise(history, 'maxWeight');
  const seriesVolume = seriesForExercise(history, 'totalVolume');
  const series1rm = seriesForExercise(history, 'est1RM');
  const seriesReps = seriesForExercise(history, 'totalReps');

  const rel = relatedExercises(rows, name, { metric: 'peakE1RM', maxLagWeeks: 6, minWeeks: 2, minAbsR: 0.2, limit: 10 });

  // group history into workouts (by calendar day)
  const groups = history.reduce((acc, r) => {
    const day = r.date.slice(0, 10); // YYYY-MM-DD (works for ISO)
    (acc[day] ||= []).push(r);
    return acc;
  }, {} as Record<string, typeof history>);

  const groupDays = Object.keys(groups).sort((a, b) => (a < b ? 1 : -1)); // newest day first

  return (
    <div>
      <div style={{ marginBottom: 12 }}>
        <Link className="btn btn-ghost btn-sm" href="/">← Back</Link>
      </div>

      <div className="page-header">
        <h1 className="page-title">{name}</h1>
        <p className="page-subtitle">
          Sets logged: <b>{totalSets}</b>
          {first ? (
            <>
              {' '}
              • First: <b>{format(new Date(first.date), 'PP')}</b>
            </>
          ) : null}
          {last ? (
            <>
              {' '}
              • Last: <b>{format(new Date(last.date), 'PP')}</b>
            </>
          ) : null}
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 18, alignItems: 'start' }}>
        <div>
          <div className="grid grid-2" style={{ marginBottom: 14 }}>
            <div className="card" style={{ background: 'var(--surface-2)' }}>
              <div className="stat-label">Last set</div>
              {last ? (
                <div style={{ marginTop: 8 }}>
                  <div style={{ fontSize: 18, fontWeight: 900 }}>
                    {last.rep} × {last.weight}
                  </div>
                  <div style={{ color: 'var(--text-secondary)', fontSize: 12, marginTop: 4 }}>{format(new Date(last.date), 'PPpp')}</div>
                </div>
              ) : (
                <div style={{ marginTop: 8, color: 'var(--text-secondary)' }}>—</div>
              )}
            </div>

            <div className="card" style={{ background: 'var(--surface-2)' }}>
              <div className="stat-label">Best weight</div>
              {bestByWeight ? (
                <div style={{ marginTop: 8 }}>
                  <div style={{ fontSize: 18, fontWeight: 900 }}>
                    {bestByWeight.rep} × {bestByWeight.weight}
                  </div>
                  <div style={{ color: 'var(--text-secondary)', fontSize: 12, marginTop: 4 }}>{format(new Date(bestByWeight.date), 'PP')}</div>
                </div>
              ) : (
                <div style={{ marginTop: 8, color: 'var(--text-secondary)' }}>—</div>
              )}
            </div>
          </div>

          <div className="card">
            <div className="stat-label" style={{ marginBottom: 10 }}>Progress</div>
            <ExerciseProgressClient series={{ volume: seriesVolume, max: seriesMaxWeight, _1rm: series1rm, reps: seriesReps }} />
          </div>

          <h2 style={{ marginTop: 22, marginBottom: 10 }}>History</h2>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Routine</th>
                  <th style={{ textAlign: 'right' }}>Reps</th>
                  <th style={{ textAlign: 'right' }}>Weight</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {groupDays.slice(0, 30).flatMap((day) => {
                  const rows = groups[day] || [];
                  const sets = rows.length;
                  const totalReps = rows.reduce((a, r) => a + (r.rep || 0), 0);
                  const totalVol = rows.reduce((a, r) => a + (r.rep || 0) * (r.weight || 0), 0);

                  const header = (
                    <tr key={`h-${day}`}>
                      <td colSpan={5} style={{ paddingTop: 14 }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'baseline',
                            justifyContent: 'space-between',
                            gap: 12,
                            padding: '10px 12px',
                            borderRadius: 12,
                            background: 'var(--surface-2)',
                            border: '1px solid var(--border)',
                          }}
                        >
                          <div style={{ fontWeight: 900 }}>{format(new Date(day), 'PP')}</div>
                          <div style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                            <b>{sets}</b> sets • <b>{totalReps}</b> reps • <b>{Math.round(totalVol)}</b> volume
                          </div>
                        </div>
                      </td>
                    </tr>
                  );

                  const body = rows.map((r, idx) => (
                    <tr key={`${day}-${idx}`}>
                      <td style={{ whiteSpace: 'nowrap' }}>{format(new Date(r.date), 'p')}</td>
                      <td style={{ color: 'var(--text-secondary)' }}>{r.routineName}</td>
                      <td style={{ textAlign: 'right' }}>{r.rep}</td>
                      <td style={{ textAlign: 'right' }}>{r.weight}</td>
                      <td style={{ textAlign: 'right' }}>
                        {r.source === 'manual' && r.id ? <DeleteSetButton id={r.id} /> : <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>—</span>}
                      </td>
                    </tr>
                  ));

                  return [header, ...body];
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <AddSetClient defaultExerciseName={name} />

          <div className="card">
            <div className="stat-label" style={{ marginBottom: 10 }}>Related exercises (from your history)</div>
            {rel.length ? (
              <div style={{ display: 'grid', gap: 8 }}>
                {rel.map((x) => (
                  <div key={x.otherExercise} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                    <div style={{ minWidth: 0 }}>
                      <Link href={`/exercise/${encodeURIComponent(x.otherExercise)}`} style={{ fontWeight: 800 }}>
                        {x.otherExercise}
                      </Link>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                        r={x.r.toFixed(2)} • lag {x.lagWeeks}w • {x.overlappingWeeks}w overlap
                      </div>
                    </div>
                    <span className="badge badge-secondary" style={{ whiteSpace: 'nowrap' }}>
                      {x.r >= 0 ? 'tracks' : 'inverse'}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
                Not enough overlapping weeks yet (need ~10+ weeks per exercise) to calculate meaningful relationships.
              </div>
            )}
            <div style={{ marginTop: 10, fontSize: 11, color: 'var(--text-muted)' }}>
              Uses weekly peak estimated 1RM (Epley) + lagged correlation (0–6 weeks).
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
