import Link from 'next/link';
import { format } from 'date-fns';
import BodyDashboardClient from '../../components/BodyDashboardClient';
import { loadBodySeries } from '../../lib/bodyMetrics';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function lastVal(points: { x: string; y: number }[]) {
  const p = points[points.length - 1];
  return p ? p.y : 0;
}

export default function BodyPage() {
  const s = loadBodySeries();

  const w = s.weight;
  const cals = s.calories;
  const protein = s.protein;

  return (
    <div>
      <div style={{ marginBottom: 12 }}>
        <Link className="btn btn-ghost btn-sm" href="/">← Back</Link>
      </div>

      <div className="page-header">
        <h1 className="page-title">Body</h1>
        <p className="page-subtitle">Weight + calories + protein pulled from your same CSV export.</p>
      </div>

      <BodyDashboardClient weight={w} calories={cals} protein={protein} />

      <div style={{ marginTop: 14, color: 'var(--text-muted)', fontSize: 12 }}>
        If you want: I can add daily rollups (sum calories/protein per day) + goals + streaks.
      </div>
    </div>
  );
}
