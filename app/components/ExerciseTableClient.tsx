'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import LineChartClient from './LineChartClient';
import MultiLineChartClient from './MultiLineChartClient';

export type ExerciseSummary = {
  exerciseName: string;
  categoryBro: 'chest_back' | 'arms' | 'legs' | 'accessories';
  categoryPpl: 'push' | 'pull' | 'legs' | 'accessories';
  totalSets: number;
  lastDate: string;
  maxWeight: number;
  maxRepsAtMaxWeight: number;
  maxVolume: number;
  bestEst1RM: number;
  // points for sparkline (already oldest -> newest)
  series: {
    maxWeight: { x: string; y: number }[];
    totalReps: { x: string; y: number }[];
    totalVolume: { x: string; y: number }[];
    est1RM: { x: string; y: number }[];
  };
};

const BRO_LABEL = {
  chest_back: 'Chest/Back',
  arms: 'Arms',
  legs: 'Legs',
  accessories: 'Accessories',
} as const;

const PPL_LABEL = {
  push: 'Push',
  pull: 'Pull',
  legs: 'Legs',
  accessories: 'Accessories',
} as const;

type SplitMode = 'bro' | 'ppl';

type SortKey = 'totalSets' | 'lastDate' | 'maxWeight' | 'maxRepsAtMaxWeight' | 'maxVolume' | 'bestEst1RM';

type SparkMetric = 'est1RM' | 'maxWeight' | 'totalVolume' | 'totalReps';

export default function ExerciseTableClient({ items }: { items: ExerciseSummary[] }) {
  const searchParams = useSearchParams();
  const [splitMode, setSplitMode] = useState<SplitMode>('bro');
  const [category, setCategory] = useState<'all' | string>('all');
  const [sortKey, setSortKey] = useState<SortKey>('totalSets');
  const [overlay, setOverlay] = useState<Record<SparkMetric, boolean>>({
    est1RM: false,
    maxWeight: false,
    totalVolume: true,
    totalReps: false,
  });
  const [range, setRange] = useState<'1m' | '3m' | '6m' | '1y' | 'all'>('6m');

  // Load persisted settings once.
  useEffect(() => {
    try {
      const raw = localStorage.getItem('wt:exerciseTableSettings');
      if (!raw) return;
      const s = JSON.parse(raw);
      if (s.splitMode) setSplitMode(s.splitMode);
      if (s.category) setCategory(s.category);
      if (s.sortKey) setSortKey(s.sortKey);
      if (s.overlay) setOverlay(s.overlay);
      if (s.range) setRange(s.range);
    } catch {}
  }, []);

  // React to URL param changes (Next workout button)
  useEffect(() => {
    try {
      const split = searchParams.get('split');
      const cat = searchParams.get('cat');
      if (split === 'bro' || split === 'ppl') setSplitMode(split);
      if (cat) setCategory(cat);
    } catch {}
  }, [searchParams]);

  useEffect(() => {
    try {
      localStorage.setItem(
        'wt:exerciseTableSettings',
        JSON.stringify({ splitMode, category, sortKey, overlay, range })
      );
    } catch {}
  }, [category, sortKey, overlay, range]);

  const filtered = useMemo(() => {
    const modeKey = splitMode === 'bro' ? 'categoryBro' : 'categoryPpl';
    const base = category === 'all' ? items : items.filter((i: any) => i[modeKey] === category);

    const sorted = base.slice().sort((a, b) => {
      if (sortKey === 'lastDate') return (a.lastDate < b.lastDate ? 1 : -1);
      const av = (a as any)[sortKey] as number;
      const bv = (b as any)[sortKey] as number;
      return bv - av;
    });

    return sorted; // show all
  }, [items, category, sortKey, splitMode]);

  function applyRange(points: { x: string; y: number }[]) {
    if (range === 'all') return points;
    const now = Date.now();
    const ms =
      range === '1m'
        ? 30 * 24 * 3600 * 1000
        : range === '3m'
          ? 90 * 24 * 3600 * 1000
          : range === '6m'
            ? 180 * 24 * 3600 * 1000
            : 365 * 24 * 3600 * 1000;
    const cutoff = now - ms;
    const filtered = points.filter((p) => {
      const t = Date.parse(p.x);
      return Number.isFinite(t) && t >= cutoff;
    });
    // if filtering removes everything, fall back to last 10 points so you always see a line
    return filtered.length ? filtered : points.slice(-10);
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: 6, padding: 3, borderRadius: 12, background: 'var(--surface-2)' }}>
            {(['bro', 'ppl'] as const).map((m) => (
              <button
                key={m}
                className={m === splitMode ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
                onClick={() => {
                  setSplitMode(m);
                  setCategory('all');
                }}
              >
                {m === 'bro' ? 'Bro split' : 'Push/Pull/Legs'}
              </button>
            ))}
          </div>

          {(splitMode === 'bro'
            ? (['all', 'chest_back', 'arms', 'legs', 'accessories'] as const)
            : (['all', 'push', 'pull', 'legs', 'accessories'] as const)
          ).map((k) => (
            <button
              key={k}
              className={k === category ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
              onClick={() => setCategory(k as any)}
            >
              {k === 'all' ? 'All' : splitMode === 'bro' ? (BRO_LABEL as any)[k] : (PPL_LABEL as any)[k]}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginLeft: 'auto' }}>
          <label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            Sort
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              style={{ marginLeft: 6, padding: '6px 8px', borderRadius: 10, border: '1px solid #ddd', fontSize: 12 }}
            >
              <option value="totalSets">Most sets</option>
              <option value="lastDate">Most recent</option>
              <option value="maxWeight">Max weight</option>
              <option value="maxRepsAtMaxWeight">Max reps @ max</option>
              <option value="maxVolume">Max volume (w×r)</option>
              <option value="bestEst1RM">Best est. 1RM</option>
            </select>
          </label>

          <label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            Range
            <select
              value={range}
              onChange={(e) => setRange(e.target.value as any)}
              style={{ marginLeft: 6, padding: '6px 8px', borderRadius: 10, border: '1px solid #ddd', fontSize: 12 }}
            >
              <option value="1m">1 mo</option>
              <option value="3m">3 mo</option>
              <option value="6m">6 mo</option>
              <option value="1y">1 yr</option>
              <option value="all">All</option>
            </select>
          </label>

          <div style={{ display: 'flex', gap: 6, alignItems: 'center', paddingLeft: 6 }}>
            {(
              [
                { k: 'totalVolume', label: 'Vol', color: '#22c55e' },
                { k: 'maxWeight', label: 'Max', color: '#60a5fa' },
                { k: 'est1RM', label: '1RM', color: '#f59e0b' },
                { k: 'totalReps', label: 'Reps', color: '#a78bfa' },
              ] as const
            ).map((x) => (
              <button
                key={x.k}
                className={overlay[x.k as SparkMetric] ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
                onClick={() => setOverlay((o) => ({ ...o, [x.k]: !o[x.k as SparkMetric] }))}
                title={`Toggle ${x.label} overlay`}
              >
                {x.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="table-container" style={{ marginTop: 14 }}>
        <table className="table" style={{ tableLayout: 'fixed', width: '100%', fontSize: 15 }}>
          <thead>
            <tr>
              <th style={{ width: 220 }}>Exercise</th>
              <th style={{ textAlign: 'right', width: 70 }}>Sets</th>
              <th style={{ width: 110 }}>Last</th>
              <th style={{ textAlign: 'right', width: 110 }}>Max</th>
              <th style={{ textAlign: 'right', width: 90 }}>Max vol</th>
              <th style={{ textAlign: 'right' }}>Trend</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.exerciseName}>
                <td>
                  <Link href={`/exercise/${encodeURIComponent(r.exerciseName)}`}>{r.exerciseName}</Link>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                    {splitMode === 'bro' ? (BRO_LABEL as any)[(r as any).categoryBro] : (PPL_LABEL as any)[(r as any).categoryPpl]}
                  </div>
                </td>
                <td style={{ textAlign: 'right' }}><b>{r.totalSets}</b></td>
                <td style={{ whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>{r.lastDate ? new Date(r.lastDate).toLocaleDateString() : '—'}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  {r.maxWeight ? (
                    <>
                      <b>{r.maxWeight}</b>×<b>{r.maxRepsAtMaxWeight}</b>
                    </>
                  ) : (
                    '—'
                  )}
                </td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{r.maxVolume ? Math.round(r.maxVolume) : '—'}</td>
                <td style={{ textAlign: 'right' }}>
                  <div style={{ width: '100%', maxWidth: 600, marginLeft: 'auto' }}>
                    {(() => {
                      // Align all overlaid series to the same X axis so hover isn't glitchy.
                      const ref = applyRange(r.series.totalVolume);
                      const align = (pts: { x: string; y: number }[]) => {
                        const m = new Map(pts.map((p) => [p.x, p.y]));
                        return ref.map((p) => ({ x: p.x, y: m.get(p.x) ?? NaN }));
                      };

                      const anyOverlay = Object.values(overlay).some(Boolean);

                      // Always use the interactive MultiLineChart so hover bubble works on the mini graphs.
                      const seriesList = (
                        anyOverlay
                          ? [
                              overlay.totalVolume ? { key: 'volume', color: '#22c55e', points: align(r.series.totalVolume) } : null,
                              overlay.maxWeight ? { key: 'max', color: '#60a5fa', points: align(r.series.maxWeight) } : null,
                              overlay.est1RM ? { key: '1rm', color: '#f59e0b', points: align(r.series.est1RM) } : null,
                              overlay.totalReps ? { key: 'reps', color: '#a78bfa', points: align(r.series.totalReps) } : null,
                            ]
                          : [{ key: 'volume', color: '#22c55e', points: align(r.series.totalVolume) }]
                      ).filter(Boolean) as any;

                      return (
                        <MultiLineChartClient
                          height={180}
                          interactive={true}
                          showExtremaLabels={false}
                          series={seriesList}
                        />
                      );
                    })()}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
