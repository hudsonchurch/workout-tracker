'use client';

import { useMemo, useState } from 'react';
import MultiLineChartClient from './MultiLineChartClient';

type Key = 'volume' | 'max' | '1rm' | 'reps';

export default function ExerciseProgressClient({
  series,
}: {
  series: {
    volume: { x: string; y: number }[];
    max: { x: string; y: number }[];
    _1rm: { x: string; y: number }[];
    reps: { x: string; y: number }[];
  };
}) {
  const [on, setOn] = useState<Record<Key, boolean>>({ volume: true, max: false, '1rm': false, reps: false });

  const aligned = useMemo(() => {
    const ref = series.volume;
    const align = (pts: { x: string; y: number }[]) => {
      const m = new Map(pts.map((p) => [p.x, p.y]));
      return ref.map((p) => ({ x: p.x, y: m.get(p.x) ?? NaN }));
    };
    return {
      volume: align(series.volume),
      max: align(series.max),
      _1rm: align(series._1rm),
      reps: align(series.reps),
    };
  }, [series]);

  const list = [
    on.volume ? { key: 'volume', color: '#22c55e', points: aligned.volume } : null,
    on.max ? { key: 'max', color: '#60a5fa', points: aligned.max } : null,
    on['1rm'] ? { key: '1rm', color: '#f59e0b', points: aligned._1rm } : null,
    on.reps ? { key: 'reps', color: '#a78bfa', points: aligned.reps } : null,
  ].filter(Boolean) as any[];

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
        {(
          [
            { k: 'volume', label: 'Volume', color: '#22c55e' },
            { k: 'max', label: 'Max', color: '#60a5fa' },
            { k: '1rm', label: '1RM', color: '#f59e0b' },
            { k: 'reps', label: 'Reps', color: '#a78bfa' },
          ] as const
        ).map((b) => (
          <button
            key={b.k}
            className={on[b.k as Key] ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
            onClick={() => setOn((o) => ({ ...o, [b.k]: !o[b.k as Key] }))}
          >
            {b.label}
          </button>
        ))}
      </div>

      <MultiLineChartClient height={260} series={list.length ? list : [{ key: 'volume', color: '#22c55e', points: aligned.volume }]} />
    </div>
  );
}
