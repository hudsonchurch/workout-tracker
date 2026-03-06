'use client';

import { useMemo, useState } from 'react';

export type HabitConsistencyDay = {
  day: string; // YYYY-MM-DD
  done: boolean;
  value: number;
};

function clamp01(x: number) {
  return Math.max(0, Math.min(1, x));
}

function level01(v: number) {
  const r = clamp01(v);
  if (r <= 0) return 0;
  if (r <= 0.25) return 1;
  if (r <= 0.5) return 2;
  if (r <= 0.75) return 3;
  return 4;
}

const COLORS = ['#111114', '#0f2f22', '#166c47', '#22c55e', '#86efac'];

export default function HabitConsistencyHeatmapClient({
  habit,
  days,
  cell = 18,
  gap = 5,
  columns = 44,
  highlightDay,
}: {
  habit: string;
  days: HabitConsistencyDay[];
  cell?: number;
  gap?: number;
  columns?: number;
  highlightDay?: string;
}) {
  const [hover, setHover] = useState<HabitConsistencyDay | null>(null);

  // For individual habits, we currently treat any done day as "full" intensity.
  // (We can later support quantity-based habits by mapping value -> intensity.)
  const grid = useMemo(() => {
    if (!days.length) return [] as (HabitConsistencyDay | null)[];
    const cols = Math.max(1, columns);
    const total = Math.ceil(days.length / cols) * cols;
    const out: (HabitConsistencyDay | null)[] = new Array(total).fill(null);
    for (let i = 0; i < days.length; i++) out[i] = days[i];
    return out;
  }, [days, columns]);

  const doneCount = useMemo(() => days.filter((d) => d.done).length, [days]);

  return (
    <div className="card" style={{ overflow: 'hidden' }}>
      <style>{`
        @keyframes nextDayBlink {
          0%, 100% { box-shadow: 0 0 0 0 rgba(52,211,153,0.0); border-color: rgba(52,211,153,0.35); }
          50% { box-shadow: 0 0 0 6px rgba(52,211,153,0.10); border-color: rgba(52,211,153,0.95); }
        }
      `}</style>

      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontWeight: 900, fontSize: 16 }}>{habit}</div>
          <div style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 4 }}>
            Brighter = done. Missing entry counts as not done. ({doneCount}/{days.length} days)
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Less</span>
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} style={{ width: cell, height: cell, borderRadius: 3, background: COLORS[i], border: '1px solid #1c1c22', display: 'inline-block' }} />
          ))}
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>More</span>
        </div>
      </div>

      <div style={{ marginTop: 14, position: 'relative' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${Math.max(1, columns)}, ${cell}px)`,
            gap,
            justifyContent: 'center',
          }}
        >
          {grid.map((day, i) => {
            const intensity = day?.done ? 1 : 0;
            const lv = level01(intensity);
            const bg = COLORS[lv];
            const isHighlight = Boolean(highlightDay && day && day.day === highlightDay);

            return (
              <div
                key={i}
                style={{
                  width: cell,
                  height: cell,
                  borderRadius: 3,
                  background: isHighlight ? 'transparent' : bg,
                  border: isHighlight ? '2px solid rgba(52,211,153,0.9)' : '1px solid #1c1c22',
                  opacity: day ? 1 : 0,
                  animation: isHighlight ? 'nextDayBlink 1.1s ease-in-out infinite' : undefined,
                }}
                onMouseEnter={() => day && setHover(day)}
                onMouseLeave={() => setHover(null)}
                title={day ? `${day.day}: ${day.done ? 'done' : 'not done'} (value=${day.value})` : ''}
              />
            );
          })}
        </div>

        <div style={{ height: 58, marginTop: 10 }}>
          {hover ? (
            <div
              style={{
                background: 'rgba(10,10,12,0.85)',
                border: '1px solid rgba(255,255,255,0.10)',
                borderRadius: 12,
                padding: '10px 12px',
                color: '#e5e7eb',
                maxWidth: 460,
              }}
            >
              <div style={{ fontWeight: 900 }}>{hover.day}</div>
              <div style={{ color: 'var(--text-secondary)', fontSize: 12, marginTop: 4 }}>
                {hover.done ? 'Done' : 'Not done'} • value <b>{hover.value}</b>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
