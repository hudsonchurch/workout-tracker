import Link from 'next/link';
import { loadWorkouts } from '../../lib/workouts';
import { loadBodySeries } from '../../lib/bodyMetrics';
import IntelligenceClient from '../../components/IntelligenceClient';
import { strengthSnapshotAll } from '../../lib/strengthIntelligence';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default function IntelligencePage() {
  const rows = loadWorkouts();
  const body = loadBodySeries();

  const rowsOut = strengthSnapshotAll(rows, body.weight, { trendWeeks: 8 });

  return (
    <div>
      <div style={{ marginBottom: 12 }}>
        <Link className="btn btn-ghost btn-sm" href="/">← Back</Link>
      </div>

      <div className="page-header">
        <h1 className="page-title">Intelligence</h1>
        <p className="page-subtitle">Strength metrics combining your lifts + bodyweight (DOTS/Wilks/relative strength), plus correlations.</p>
      </div>

      <IntelligenceClient rows={rowsOut} />
    </div>
  );
}
