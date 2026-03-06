import Link from 'next/link';
import { format } from 'date-fns';
import { loadWorkouts } from '../../lib/workouts';
import LineChartClient from '../../components/LineChartClient';
import { weeklySeries, weeklySummaries } from '../../lib/stats';

function scoreWeek(w: { totalSets: number; totalReps: number; totalVolume: number }) {
  // simple, readable scoring (tweak later)
  const s1 = Math.min(40, w.totalSets * 2); // up to 20 sets => 40
  const s2 = Math.min(30, w.totalReps / 10); // 300 reps => 30
  const s3 = Math.min(30, w.totalVolume / 2000); // 60k vol => 30
  return Math.round(s1 + s2 + s3);
}

export default function WeeklyPage() {
  const rows = loadWorkouts();
  const weeks = weeklySummaries(rows, 1);

  const top = weeks[0];
  const bestByVolume = weeks.slice().sort((a, b) => b.totalVolume - a.totalVolume)[0];

  return (
    <div>
      <div style={{ marginBottom: 12 }}>
        <Link className="btn btn-ghost btn-sm" href="/">← Back</Link>
      </div>

      <div className="page-header">
        <h1 className="page-title">Weekly Summary</h1>
        <p className="page-subtitle">Weeks start Monday. Score is sets + reps + volume (simple and readable).</p>
      </div>

      <div className="grid grid-2">
        {top ? (
          <div className="stat-card">
            <div className="stat-label">Most recent week</div>
            <div style={{ marginTop: 8, fontSize: 18, fontWeight: 900 }}>
              {format(new Date(top.weekStart), 'PP')} • {scoreWeek(top)}/100
            </div>
            <div style={{ marginTop: 8, color: 'var(--text-secondary)', fontSize: 13 }}>
              Sets {top.totalSets} • Reps {top.totalReps} • Volume {Math.round(top.totalVolume)} • Max {top.maxWeight}
            </div>
          </div>
        ) : null}

        {bestByVolume ? (
          <div className="stat-card">
            <div className="stat-label">Best week (volume)</div>
            <div style={{ marginTop: 8, fontSize: 18, fontWeight: 900 }}>{format(new Date(bestByVolume.weekStart), 'PP')}</div>
            <div style={{ marginTop: 8, color: 'var(--text-secondary)', fontSize: 13 }}>
              Volume {Math.round(bestByVolume.totalVolume)} • Sets {bestByVolume.totalSets}
            </div>
          </div>
        ) : null}
      </div>

      <h2 style={{ marginTop: 22, marginBottom: 10 }}>Trend (weekly volume)</h2>
      <div className="card">
        <LineChartClient points={weeklySeries(rows, 'totalVolume').slice(-52)} />
        <div style={{ marginTop: 8, color: 'var(--text-muted)', fontSize: 12 }}>Last 52 weeks (volume = weight×reps)</div>
      </div>

      <h2 style={{ marginTop: 22, marginBottom: 10 }}>All weeks</h2>
      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              <th>Week</th>
              <th style={{ textAlign: 'right' }}>Score</th>
              <th style={{ textAlign: 'right' }}>Sets</th>
              <th style={{ textAlign: 'right' }}>Reps</th>
              <th style={{ textAlign: 'right' }}>Volume</th>
              <th style={{ textAlign: 'right' }}>Max wt</th>
            </tr>
          </thead>
          <tbody>
            {weeks.slice(0, 104).map((w) => (
              <tr key={w.weekStart}>
                <td>{format(new Date(w.weekStart), 'PP')}</td>
                <td style={{ textAlign: 'right' }}>{scoreWeek(w)}</td>
                <td style={{ textAlign: 'right' }}>{w.totalSets}</td>
                <td style={{ textAlign: 'right' }}>{w.totalReps}</td>
                <td style={{ textAlign: 'right' }}>{Math.round(w.totalVolume)}</td>
                <td style={{ textAlign: 'right' }}>{w.maxWeight}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
