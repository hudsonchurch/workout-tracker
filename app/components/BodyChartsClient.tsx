'use client';

import { useMemo, useState } from 'react';
import HoverLineChart from './HoverLineChart';

type Pt = { x: string; y: number };

function maxDate(points: Pt[]): number {
  return Math.max(0, ...points.map((p) => new Date(p.x).getTime()).filter((t) => Number.isFinite(t)));
}

function cut(points: Pt[], windowDays: number): Pt[] {
  if (!points.length) return points;
  const end = maxDate(points);
  if (!end) return points;
  const cutoff = end - windowDays * 86400000;
  return points.filter((p) => new Date(p.x).getTime() >= cutoff);
}

export default function BodyChartsClient({
  weight,
  calories,
  protein,
}: {
  weight: Pt[];
  calories: Pt[];
  protein: Pt[];
}) {
  const allEnd = useMemo(() => Math.max(maxDate(weight), maxDate(calories), maxDate(protein)), [weight, calories, protein]);
  const allStart = useMemo(() => {
    const times = [...weight, ...calories, ...protein].map((p) => new Date(p.x).getTime()).filter((t) => Number.isFinite(t));
    return times.length ? Math.min(...times) : 0;
  }, [weight, calories, protein]);

  const maxWindowDays = allEnd && allStart ? Math.max(7, Math.ceil((allEnd - allStart) / 86400000) + 1) : 365;

  // Slider = zoom window (days). Use a log curve so it’s not insanely sensitive at the low end.
  const [zoom, setZoom] = useState<number>(70); // 0..100
  const windowDays = useMemo(() => {
    const minD = 7;
    const maxD = maxWindowDays;
    const t = Math.max(0, Math.min(1, zoom / 100));
    // log interpolation
    const v = Math.exp(Math.log(minD) * (1 - t) + Math.log(maxD) * t);
    // snap to whole days
    return Math.max(7, Math.min(maxD, Math.round(v)));
  }, [zoom, maxWindowDays]);

  const w = useMemo(() => cut(weight, windowDays), [weight, windowDays]);
  const c = useMemo(() => cut(calories, windowDays), [calories, windowDays]);
  const p = useMemo(() => cut(protein, windowDays), [protein, windowDays]);

  return (
    <div>
      {/* Make range control the same visual weight as the "Latest" stat cards */}
      <div className="stat-card" style={{ background: 'var(--surface-2)', marginTop: 6, padding: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'baseline', flexWrap: 'wrap' }}>
          <div>
            <div className="stat-label">Range</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
              Showing last <b>{windowDays}</b> days
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-secondary btn-sm" onClick={() => setZoom(0)}>1w</button>
            <button className="btn btn-secondary btn-sm" onClick={() => setZoom(22)}>1m</button>
            <button className="btn btn-secondary btn-sm" onClick={() => setZoom(40)}>3m</button>
            <button className="btn btn-secondary btn-sm" onClick={() => setZoom(55)}>6m</button>
            <button className="btn btn-secondary btn-sm" onClick={() => setZoom(75)}>1y</button>
            <button className="btn btn-secondary btn-sm" onClick={() => setZoom(100)}>all</button>
          </div>
        </div>

        <div style={{ marginTop: 10 }}>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            style={{ width: '100%' }}
          />
        </div>
      </div>

      <h2 style={{ marginTop: 22, marginBottom: 10 }}>Weight trend</h2>
      <div className="card">
        {w.length >= 2 ? <HoverLineChart points={w} height={200} stroke="#60a5fa" label="Weight (lb)" /> : <div style={{ color: 'var(--text-secondary)' }}>Not enough weight points yet.</div>}
      </div>

      <h2 style={{ marginTop: 22, marginBottom: 10 }}>Calories trend</h2>
      <div className="card">
        {c.length >= 2 ? <HoverLineChart points={c} height={200} stroke="#22c55e" label="Calories" /> : <div style={{ color: 'var(--text-secondary)' }}>Not enough calorie points yet.</div>}
      </div>

      <h2 style={{ marginTop: 22, marginBottom: 10 }}>Protein trend</h2>
      <div className="card">
        {p.length >= 2 ? <HoverLineChart points={p} height={200} stroke="#f59e0b" label="Protein (g)" /> : <div style={{ color: 'var(--text-secondary)' }}>Not enough protein points yet.</div>}
      </div>
    </div>
  );
}
