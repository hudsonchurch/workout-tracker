'use client';

import { useMemo } from 'react';

export default function LineChart({
  points,
  height = 80,
  stroke = '#22c55e',
}: {
  points: { x: string; y: number }[];
  height?: number;
  stroke?: string;
}) {
  const { pathD, minY, maxY } = useMemo(() => {
    const pts = points.filter((p) => Number.isFinite(p.y));
    if (pts.length < 2) return { pathD: '', minY: 0, maxY: 0 };

    const ys = pts.map((p) => p.y);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const span = maxY - minY || 1;

    const w = 600;
    const h = height;
    const pad = 12;

    const d = pts
      .map((p, i) => {
        const x = pad + (i * (w - pad * 2)) / (pts.length - 1);
        const y = pad + (1 - (p.y - minY) / span) * (h - pad * 2);
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');

    return { pathD: d, minY, maxY };
  }, [points, height]);

  if (!pathD) {
    return <div style={{ color: '#888', fontSize: 12 }}>Not enough data to chart yet.</div>;
  }

  return (
    <div style={{ width: '100%', maxWidth: 700 }}>
      <svg viewBox={`0 0 600 ${height}`} width="100%" height={height} style={{ display: 'block' }}>
        <path d={pathD} fill="none" stroke={stroke} strokeWidth="2" />
      </svg>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#777' }}>
        <span>min {minY.toFixed(1)}</span>
        <span>max {maxY.toFixed(1)}</span>
      </div>
    </div>
  );
}
