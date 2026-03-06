'use client';

import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import HoverLineChart from './HoverLineChart';
import WeightChartCardClient from './WeightChartCardClient';

type Pt = { x: string; y: number };

function maxDate(points: Pt[]): number {
  return Math.max(0, ...points.map((p) => new Date(p.x).getTime()).filter((t) => Number.isFinite(t)));
}
function minDate(points: Pt[]): number {
  const times = points.map((p) => new Date(p.x).getTime()).filter((t) => Number.isFinite(t));
  return times.length ? Math.min(...times) : 0;
}

function cut(points: Pt[], windowDays: number): Pt[] {
  if (!points.length) return points;
  const end = maxDate(points);
  if (!end) return points;
  const cutoff = end - windowDays * 86400000;
  return points.filter((p) => new Date(p.x).getTime() >= cutoff);
}

function lastVal(points: Pt[]): Pt | null {
  return points.length ? points[points.length - 1] : null;
}

export default function BodyDashboardClient({ weight, calories, protein }: { weight: Pt[]; calories: Pt[]; protein: Pt[] }) {
  const allEnd = useMemo(() => Math.max(maxDate(weight), maxDate(calories), maxDate(protein)), [weight, calories, protein]);
  const allStart = useMemo(() => Math.min(...[minDate(weight), minDate(calories), minDate(protein)].filter(Boolean)), [weight, calories, protein]);
  const maxWindowDays = allEnd && allStart ? Math.max(7, Math.ceil((allEnd - allStart) / 86400000) + 1) : 365;

  // log-scaled zoom slider (stable sensitivity)
  const [zoom, setZoom] = useState<number>(70); // 0..100
  const windowDays = useMemo(() => {
    const minD = 7;
    const maxD = maxWindowDays;
    const t = Math.max(0, Math.min(1, zoom / 100));
    const v = Math.exp(Math.log(minD) * (1 - t) + Math.log(maxD) * t);
    return Math.max(7, Math.min(maxD, Math.round(v)));
  }, [zoom, maxWindowDays]);

  const w = useMemo(() => cut(weight, windowDays), [weight, windowDays]);
  const c = useMemo(() => cut(calories, windowDays), [calories, windowDays]);
  const p = useMemo(() => cut(protein, windowDays), [protein, windowDays]);

  const lw = lastVal(weight);
  const lc = lastVal(calories);
  const lp = lastVal(protein);

  return (
    <div>
      <div className="grid grid-3">
        <div className="stat-card">
          <div className="stat-label">Latest weight</div>
          <div style={{ marginTop: 8, fontSize: 26, fontWeight: 900 }}>{lw ? `${lw.y.toFixed(0)} lb` : '—'}</div>
          <div style={{ marginTop: 8, color: 'var(--text-secondary)', fontSize: 12 }}>{lw ? format(new Date(lw.x), 'PPp') : 'No entries yet'}</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Latest calories</div>
          <div style={{ marginTop: 8, fontSize: 26, fontWeight: 900 }}>{lc ? `${Math.round(lc.y)}` : '—'}</div>
          <div style={{ marginTop: 8, color: 'var(--text-secondary)', fontSize: 12 }}>{lc ? format(new Date(lc.x), 'PPp') : 'No entries yet'}</div>
        </div>

        <div className="stat-card" style={{ padding: 12, background: 'var(--surface-2)' }}>
          <div className="stat-label">Latest protein</div>
          <div style={{ marginTop: 6, fontSize: 20, fontWeight: 900 }}>{lp ? `${Math.round(lp.y)}g` : '—'}</div>
          <div style={{ marginTop: 6, color: 'var(--text-secondary)', fontSize: 12 }}>{lp ? format(new Date(lp.x), 'PPp') : 'No entries yet'}</div>
        </div>
      </div>

      {/* Range control goes under Latest weight (same 1/3 width) */}
      <div className="grid grid-3" style={{ marginTop: 12 }}>
        <div className="stat-card" style={{ background: 'var(--surface-2)' }}>
          <div className="stat-label">Range</div>
          <div style={{ marginTop: 8, fontSize: 18, fontWeight: 900 }}>Last {windowDays} days</div>
          <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-secondary btn-sm" onClick={() => setZoom(0)}>1w</button>
            <button className="btn btn-secondary btn-sm" onClick={() => setZoom(22)}>1m</button>
            <button className="btn btn-secondary btn-sm" onClick={() => setZoom(40)}>3m</button>
            <button className="btn btn-secondary btn-sm" onClick={() => setZoom(55)}>6m</button>
            <button className="btn btn-secondary btn-sm" onClick={() => setZoom(75)}>1y</button>
            <button className="btn btn-secondary btn-sm" onClick={() => setZoom(100)}>all</button>
          </div>
          <div style={{ marginTop: 12 }}>
            <input type="range" min={0} max={100} step={1} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} style={{ width: '100%' }} />
          </div>
        </div>
        <div />
        <div />
      </div>

      <h2 style={{ marginTop: 22, marginBottom: 10 }}>Weight</h2>
      {w.length >= 2 ? (
        <WeightChartCardClient points={w} forecastDays={Math.max(7, Math.round(windowDays * 0.2))} />
      ) : (
        <div className="card" style={{ color: 'var(--text-secondary)' }}>Not enough weight points yet.</div>
      )}

      <h2 style={{ marginTop: 22, marginBottom: 10 }}>Calories trend</h2>
      <div className="card">
        {c.length >= 2 ? <HoverLineChart points={c} height={220} stroke="#22c55e" label="Calories" /> : <div style={{ color: 'var(--text-secondary)' }}>Not enough calorie points yet.</div>}
      </div>

      <h2 style={{ marginTop: 22, marginBottom: 10 }}>Protein trend</h2>
      <div className="card">
        {p.length >= 2 ? <HoverLineChart points={p} height={220} stroke="#f59e0b" label="Protein (g)" /> : <div style={{ color: 'var(--text-secondary)' }}>Not enough protein points yet.</div>}
      </div>
    </div>
  );
}
