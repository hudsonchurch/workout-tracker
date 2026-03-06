'use client';

import { useMemo, useState } from 'react';

type Pt = { x: string; y: number };

function maxDate(points: Pt[]): number {
  return Math.max(0, ...points.map((p) => new Date(p.x).getTime()).filter((t) => Number.isFinite(t)));
}

function minDate(points: Pt[]): number {
  const times = points.map((p) => new Date(p.x).getTime()).filter((t) => Number.isFinite(t));
  return times.length ? Math.min(...times) : 0;
}

export default function BodyRangeClient({
  weight,
  calories,
  protein,
  onWindowDays,
}: {
  weight: Pt[];
  calories: Pt[];
  protein: Pt[];
  onWindowDays: (days: number) => void;
}) {
  const allEnd = useMemo(() => Math.max(maxDate(weight), maxDate(calories), maxDate(protein)), [weight, calories, protein]);
  const allStart = useMemo(() => Math.min(...[minDate(weight), minDate(calories), minDate(protein)].filter(Boolean)), [weight, calories, protein]);

  const maxWindowDays = allEnd && allStart ? Math.max(7, Math.ceil((allEnd - allStart) / 86400000) + 1) : 365;

  const [zoom, setZoom] = useState<number>(70); // 0..100

  const windowDays = useMemo(() => {
    const minD = 7;
    const maxD = maxWindowDays;
    const t = Math.max(0, Math.min(1, zoom / 100));
    const v = Math.exp(Math.log(minD) * (1 - t) + Math.log(maxD) * t);
    return Math.max(7, Math.min(maxD, Math.round(v)));
  }, [zoom, maxWindowDays]);

  // emit
  useMemo(() => {
    onWindowDays(windowDays);
  }, [windowDays]);

  return (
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
  );
}
