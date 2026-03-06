import Link from 'next/link';
import HabitHeatmapClient from '../../components/HabitHeatmapClient';
import { loadHabits, listHabits, dailyHabitCompletion, habitCalendarRange, habitCompletionRate, habitDateSpan } from '../../lib/habits';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default function HabitsPage() {
  const rows = loadHabits();
  const habits = listHabits(rows);
  const totalHabits = habits.length;

  const all = dailyHabitCompletion(rows);
  const last = all[all.length - 1]?.day;
  const first = all[0]?.day;

  let days: any[] = [];
  let highlightDay: string | undefined;

  if (first && last) {
    const todayKey = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
    const endKey = todayKey > last ? todayKey : last;

    // Blink on *today* (not tomorrow). When the date rolls over, todayKey changes automatically.
    highlightDay = todayKey;

    days = habitCalendarRange(all, first, endKey, totalHabits);
  }

  return (
    <div>
      <div style={{ marginBottom: 12 }}>
        <Link className="btn btn-ghost btn-sm" href="/">← Back</Link>
      </div>

      <div className="page-header">
        <h1 className="page-title">Habits</h1>
        <p className="page-subtitle">GitHub-style grid, but the color is your daily habit completion %.</p>
      </div>

      <HabitHeatmapClient title={`Habit completion (all time) — ${totalHabits} habits`} days={days} cell={18} gap={5} columns={44} highlightDay={highlightDay} />

      <div style={{ marginTop: 12, color: 'var(--text-muted)', fontSize: 12 }}>
        Rule: any habit entry with value &gt; 0 counts as done for that day. Missing entries count as not done.
      </div>

      <div style={{ marginTop: 16 }}>
        <div style={{ fontWeight: 900, marginBottom: 8 }}>Per-habit consistency (ranked)</div>
        <div style={{ color: 'var(--text-muted)', fontSize: 12, marginBottom: 10 }}>
          Sorted by last 30 days (missing days count as not done).
        </div>

        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Habit</th>
                <th style={{ textAlign: 'right' }}>30d</th>
                <th style={{ textAlign: 'right' }}>90d</th>
                <th style={{ textAlign: 'right' }}>All-time</th>
              </tr>
            </thead>
            <tbody>
              {habits
                .map((h) => {
                  const r30 = habitCompletionRate(rows, h, 30);
                  const r90 = habitCompletionRate(rows, h, 90);
                  const span = habitDateSpan(rows, h);
                  const firstDay = span.min;
                  const today = new Date().toLocaleDateString('en-CA');

                  let allTime = 0;
                  if (firstDay) {
                    const start = new Date(firstDay + 'T00:00:00').getTime();
                    const end = new Date(today + 'T00:00:00').getTime();
                    const days = Math.max(1, Math.round((end - start) / (24 * 3600 * 1000)) + 1);
                    allTime = habitCompletionRate(rows, h, days);
                  }

                  return { h, r30, r90, allTime };
                })
                .sort((a, b) => (b.r30 - a.r30) || (b.r90 - a.r90) || a.h.localeCompare(b.h))
                .map((x) => (
                  <tr key={x.h}>
                    <td>
                      <Link href={`/habits/${encodeURIComponent(x.h)}`}>{x.h}</Link>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <b>{Math.round(x.r30 * 100)}%</b>
                    </td>
                    <td style={{ textAlign: 'right' }}>{Math.round(x.r90 * 100)}%</td>
                    <td style={{ textAlign: 'right' }}>{Math.round(x.allTime * 100)}%</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
