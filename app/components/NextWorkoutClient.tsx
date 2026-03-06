'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

type SplitMode = 'bro' | 'ppl';

type NextWorkout = {
  splitMode: SplitMode;
  nextKey: string;
  label: string;
  href: string;
  lastHit: string | null;
};

function inferLastType(routineName: string, splitMode: SplitMode): string {
  const s = (routineName || '').toLowerCase();
  if (splitMode === 'bro') {
    if (s.includes('leg')) return 'legs';
    if (s.includes('arm')) return 'arms';
    if (s.includes('chest') || s.includes('back')) return 'chest_back';
    return 'accessories';
  }

  // ppl
  if (s.includes('leg')) return 'legs';
  if (/(row|pull|lat)/.test(s)) return 'pull';
  if (/(chest|bench|press|fly|push|tri)/.test(s)) return 'push';
  return 'accessories';
}

function pickOldest(
  splitMode: SplitMode,
  dates: Record<string, string | null>
): { key: string; label: string; lastHit: string | null } {
  const keys: string[] =
    splitMode === 'bro'
      ? ['chest_back', 'arms', 'legs', 'accessories']
      : ['push', 'pull', 'legs', 'accessories'];

  // pick the category with the oldest lastHit date (null => very old)
  let best: string = keys[0];
  for (const k of keys) {
    const a = dates[best];
    const b = dates[k];
    if (!b) {
      best = k;
      continue;
    }
    if (!a) continue;
    if (b < a) best = k;
  }

  const label =
    splitMode === 'bro'
      ? best === 'chest_back'
        ? 'Chest/Back'
        : best[0].toUpperCase() + best.slice(1)
      : best.toUpperCase();

  return { key: best, label, lastHit: dates[best] || null };
}

export default function NextWorkoutClient({
  lastRoutineName,
  broCatLast,
  pplCatLast,
}: {
  lastRoutineName: string;
  broCatLast: Record<string, string | null>;
  pplCatLast: Record<string, string | null>;
}) {
  const [splitMode, setSplitMode] = useState<SplitMode>('bro');

  useEffect(() => {
    try {
      const raw = localStorage.getItem('wt:exerciseTableSettings');
      if (!raw) return;
      const s = JSON.parse(raw);
      if (s.splitMode === 'ppl' || s.splitMode === 'bro') setSplitMode(s.splitMode);
    } catch {}
  }, []);

  const next: NextWorkout = useMemo(() => {
    const dates = splitMode === 'bro' ? broCatLast : pplCatLast;
    const pick = pickOldest(splitMode, dates);
    return {
      splitMode,
      nextKey: pick.key,
      label: pick.label,
      lastHit: pick.lastHit,
      href: `/?split=${splitMode}&cat=${encodeURIComponent(pick.key)}`,
    };
  }, [splitMode, broCatLast, pplCatLast]);

  return (
    <div className="stat-card">
      <div className="stat-label">Next workout</div>
      <div style={{ marginTop: 10, fontSize: 18, fontWeight: 900 }}>{next.label}</div>
      <div style={{ marginTop: 6, color: 'var(--text-secondary)', fontSize: 12 }}>
        Oldest (least recently hit) category.
        {next.lastHit ? ` Last hit: ${new Date(next.lastHit).toLocaleDateString()}` : ' (no history)'}
      </div>
      <div style={{ marginTop: 14, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <Link className="btn btn-primary" href={next.href}>Show me what to hit</Link>
        <button
          className="btn btn-secondary"
          onClick={() => {
            const nextMode: SplitMode = splitMode === 'bro' ? 'ppl' : 'bro';
            setSplitMode(nextMode);
            try {
              const raw = localStorage.getItem('wt:exerciseTableSettings');
              const s = raw ? JSON.parse(raw) : {};
              localStorage.setItem('wt:exerciseTableSettings', JSON.stringify({ ...s, splitMode: nextMode, category: 'all' }));
            } catch {}
          }}
        >
          Switch to {splitMode === 'bro' ? 'PPL' : 'Bro'}
        </button>
      </div>
    </div>
  );
}
