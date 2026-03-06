'use client';

import { useMemo, useState } from 'react';

type Day = {
  day: string; // YYYY-MM-DD
  totalVolume: number;
  totalSets: number;
  totalReps: number;
};

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

function level(vol: number, maxVol: number) {
  if (!maxVol) return 0;
  // quantize (GitHub-ish)
  const r = vol / maxVol;
  if (r <= 0) return 0;
  if (r <= 0.25) return 1;
  if (r <= 0.5) return 2;
  if (r <= 0.75) return 3;
  return 4;
}

const COLORS = ['#111114', '#0f2f22', '#166c47', '#22c55e', '#86efac'];

export default function ContributionHeatmapClient({
  days,
  title,
  cell = 18,
  gap = 5,
  columns = 53,
  highlightDay,
}: {
  days: Day[];
  title?: string;
  cell?: number;
  gap?: number;
  columns?: number;
  highlightDay?: string; // YYYY-MM-DD
}) {
  const [hover, setHover] = useState<Day | null>(null);

  const maxVol = useMemo(() => Math.max(0, ...days.map((d) => d.totalVolume || 0)), [days]);

  // Row-major grid: day 1 at top-left, day 2 to its right, etc.
  // This is NOT weekday-aligned; it's a pure "streak" grid.
  const grid = useMemo(() => {
    if (!days.length) return [] as (Day | null)[];
    const cols = Math.max(1, columns);
    const total = Math.ceil(days.length / cols) * cols;
    const out: (Day | null)[] = new Array(total).fill(null);
    for (let i = 0; i < days.length; i++) out[i] = days[i];
    return out;
  }, [days, columns]);

  // sizing comes from props

  return (
    <div className="card" style={{ overflow: 'hidden' }}>
      <style>{`
        @keyframes nextDayBlink {
          0%, 100% { box-shadow: 0 0 0 0 rgba(52,211,153,0.0); border-color: rgba(52,211,153,0.35); }
          50% { box-shadow: 0 0 0 6px rgba(52,211,153,0.10); border-color: rgba(52,211,153,0.95); }
        }
      `}</style>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <div style={{ fontWeight: 900, fontSize: 16 }}>{title || 'Training consistency'}</div>
          <div style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 4 }}>Darker = more total volume (weight×reps). Includes every day.</div>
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
            const vol = day?.totalVolume || 0;
            const lv = level(vol, maxVol);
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
                  cursor: day ? 'default' : 'default',
                  opacity: day ? 1 : 0,
                  animation: isHighlight ? 'nextDayBlink 1.1s ease-in-out infinite' : undefined,
                }}
                onMouseEnter={() => day && setHover(day)}
                onMouseLeave={() => setHover(null)}
                title={day ? `${day.day}: ${Math.round(day.totalVolume)} vol (${day.totalSets} sets)` : ''}
              />
            );
          })}
        </div>

        {/* reserve space for hover tooltip so the grid never "shakes" on hover */}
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
                Volume <b>{Math.round(hover.totalVolume).toLocaleString()}</b> • Sets <b>{hover.totalSets}</b> • Reps <b>{hover.totalReps}</b>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
