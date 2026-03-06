import Link from 'next/link';
import HabitConsistencyHeatmapClient from '../../../components/HabitConsistencyHeatmapClient';
import { loadHabits, habitDateSpan, habitDailySeries, habitCompletionRate } from '../../../lib/habits';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function HabitPage({ params }: { params: any }) {
  const habit = decodeURIComponent(params?.habit || '');
  const rows = loadHabits();

  const span = habitDateSpan(rows, habit);
  const first = span.min;
  const last = span.max;

  let days: any[] = [];
  let highlightDay: string | undefined;

  if (first && last) {
    const todayKey = new Date().toLocaleDateString('en-CA');
    const endKey = todayKey > last ? todayKey : last;

    // Blink on *today* (not tomorrow). When the date rolls over, todayKey changes automatically.
    highlightDay = todayKey;

    days = habitDailySeries(rows, habit, first, endKey);
  }

  const r30 = habitCompletionRate(rows, habit, 30);
  const r90 = habitCompletionRate(rows, habit, 90);

  return (
    <div>
      <div style={{ marginBottom: 12, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <Link className="btn btn-ghost btn-sm" href="/habits">← Habits</Link>
        <Link className="btn btn-ghost btn-sm" href="/">Home</Link>
      </div>

      <div className="page-header">
        <h1 className="page-title">Habit: {habit}</h1>
        <p className="page-subtitle">Consistency grid for this habit only.</p>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
        <span className="badge badge-accent">30d: {Math.round(r30 * 100)}%</span>
        <span className="badge badge-accent">90d: {Math.round(r90 * 100)}%</span>
      </div>

      <HabitConsistencyHeatmapClient habit={habit} days={days} cell={18} gap={5} columns={44} highlightDay={highlightDay} />

      <div style={{ marginTop: 12, color: 'var(--text-muted)', fontSize: 12 }}>
        Rule: value &gt; 0 counts as done. No entry means not done.
      </div>
    </div>
  );
}
