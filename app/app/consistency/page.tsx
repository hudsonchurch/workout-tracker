import Link from 'next/link';
import { loadWorkouts } from '../../lib/workouts';
import { dailyTraining, calendarRange } from '../../lib/calendar';
import ContributionHeatmapClient from '../../components/ContributionHeatmapClient';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default function ConsistencyPage() {
  const rows = loadWorkouts();
  const all = dailyTraining(rows);

  const last = all[all.length - 1]?.day;

  const first = all[0]?.day;

  // Include every day from the very first entry to (max(today,last)) + 1 day (teaser square).
  let days: any[] = [];
  let highlightDay: string | undefined;
  if (first && last) {
    // IMPORTANT: use local date keys (not UTC) so "today" matches what you see in PT.
    const todayKey = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
    const endKey = todayKey > last ? todayKey : last;

    const end = new Date(endKey + 'T00:00:00');
    const next = new Date(end);
    next.setDate(end.getDate() + 1);
    highlightDay = next.toLocaleDateString('en-CA');

    days = calendarRange(all, first, highlightDay);
  }

  return (
    <div>
      <div style={{ marginBottom: 12 }}>
        <Link className="btn btn-ghost btn-sm" href="/">← Back</Link>
      </div>

      <div className="page-header">
        <h1 className="page-title">Consistency</h1>
        <p className="page-subtitle">GitHub-style contribution graph, but for training volume.</p>
      </div>

      <ContributionHeatmapClient title="Training volume (all time)" days={days} cell={18} gap={5} columns={44} highlightDay={highlightDay} />

      <div style={{ marginTop: 12, color: 'var(--text-muted)', fontSize: 12 }}>
        Top-left is your first logged day. Each next square to the right is the next day. Every day is included (rest days are empty). The blinking square is your next day to fill.
      </div>
    </div>
  );
}
