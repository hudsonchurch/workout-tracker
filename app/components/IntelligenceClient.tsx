'use client';

import { useMemo, useState } from 'react';

type Row = {
  exerciseName: string;
  lastWeek: string;
  lastPeakE1RM: number;
  bwLb: number;
  relStrength: number;
  dots: number;
  wilks: number;
  allometric: number;
  trendPerWeek: number;
  trendR2: number;
  effLbPerLb: number; // Δstrength / ΔBW
  pred4w: number;
  pred8w: number;
};

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

export default function IntelligenceClient({ rows }: { rows: Row[] }) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'e1rm' | 'rel' | 'dots' | 'trend' | 'eff'>('e1rm');
  const [picked, setPicked] = useState<string>(rows[0]?.exerciseName || '');

  const filtered = useMemo(() => {
    const qq = q.trim().toLowerCase();
    const r = qq ? rows.filter((x) => x.exerciseName.toLowerCase().includes(qq)) : rows.slice();
    const key = sort;
    const sorted = r.sort((a, b) => {
      const va = key === 'e1rm' ? a.lastPeakE1RM : key === 'rel' ? a.relStrength : key === 'dots' ? a.dots : key === 'trend' ? a.trendPerWeek : a.effLbPerLb;
      const vb = key === 'e1rm' ? b.lastPeakE1RM : key === 'rel' ? b.relStrength : key === 'dots' ? b.dots : key === 'trend' ? b.trendPerWeek : b.effLbPerLb;
      return (vb || 0) - (va || 0);
    });
    return sorted;
  }, [rows, q, sort]);

  const pickedRow = useMemo(() => rows.find((r) => r.exerciseName === picked) || filtered[0], [rows, picked, filtered]);

  // what-if bodyweight
  const [bw, setBw] = useState(() => Math.round(pickedRow?.bwLb || 180));

  const [scaleLiftWithBw, setScaleLiftWithBw] = useState(true);

  const whatIf = useMemo(() => {
    if (!pickedRow) return null;
    const curBw = pickedRow.bwLb || 1;

    // Model: if BW changes, strength changes ~BW^(2/3) (allometric-ish). You can toggle this off.
    const exp = 2 / 3;
    const liftScale = scaleLiftWithBw ? Math.pow(bw / curBw, exp) : 1;
    const e1rm = pickedRow.lastPeakE1RM * liftScale;

    // Recompute scores at the new BW with the (optionally) scaled lift.
    const dots = pickedRow.dots * liftScale * Math.pow(bw / curBw, 0); // dots already includes coeff; scale by lift only
    const wilks = pickedRow.wilks * liftScale;

    return {
      e1rm,
      rel: e1rm / bw,
      dots,
      wilks,
      liftScale,
    };
  }, [pickedRow, bw, scaleLiftWithBw]);

  return (
    <div>
      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        {/* Search + sort */}
        <div className="card" style={{ background: 'var(--surface-2)' }}>
          <div style={{ display: 'grid', gap: 12 }}>
            <div>
              <div className="stat-label">Search exercises</div>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="squat / curl / hamstring…"
                style={{ marginTop: 6, padding: '10px 12px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text)', width: '100%' }}
              />
            </div>

            <div>
              <div className="stat-label">Rank by</div>
              <div style={{ marginTop: 6, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button className={`btn btn-sm ${sort === 'e1rm' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setSort('e1rm')}>e1RM</button>
                <button className={`btn btn-sm ${sort === 'rel' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setSort('rel')}>Strength / BW</button>
                <button className={`btn btn-sm ${sort === 'dots' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setSort('dots')}>DOTS</button>
                <button className={`btn btn-sm ${sort === 'trend' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setSort('trend')}>Progress speed</button>
                <button className={`btn btn-sm ${sort === 'eff' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setSort('eff')}>Efficiency</button>
              </div>
            </div>
          </div>
        </div>

        {/* What-if */}
        <div className="card" style={{ background: 'var(--surface-2)' }}>
          <div className="stat-label">What‑if calculator</div>
          <div style={{ marginTop: 8, color: 'var(--text-secondary)', fontSize: 12 }}>
            Change bodyweight and see how your scores would look for a chosen lift.
          </div>

          <div style={{ marginTop: 10 }}>
            <select value={picked} onChange={(e) => setPicked(e.target.value)} style={{ width: '100%', padding: '10px 12px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text)' }}>
              {rows.map((r) => (
                <option key={r.exerciseName} value={r.exerciseName}>
                  {r.exerciseName}
                </option>
              ))}
            </select>

            <div style={{ marginTop: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: 12 }}>
                <span>Bodyweight</span>
                <b>{bw} lb</b>
              </div>
              <input type="range" min={120} max={260} value={bw} onChange={(e) => setBw(clamp(Number(e.target.value), 120, 260))} style={{ width: '100%', marginTop: 6 }} />

              <div style={{ marginTop: 12, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <label style={{ display: 'flex', gap: 8, alignItems: 'center', color: 'var(--text-secondary)', fontSize: 12 }}>
                  <input type="checkbox" checked={scaleLiftWithBw} onChange={(e) => setScaleLiftWithBw(e.target.checked)} />
                  Assume lift scales with BW
                </label>
                <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                  ({scaleLiftWithBw ? 'uses BW^(2/3)' : 'keeps lift fixed'})
                </span>
              </div>

              {whatIf ? (
                <div style={{ marginTop: 10, color: 'var(--text-secondary)', fontSize: 12 }}>
                  e1RM: <b>{Math.round(whatIf.e1rm)}</b> • Strength/BW: <b>{whatIf.rel.toFixed(2)}</b>
                  {scaleLiftWithBw ? <span style={{ color: 'var(--text-muted)' }}> • lift×{whatIf.liftScale.toFixed(2)}</span> : null}
                </div>
              ) : null}

              {whatIf ? (
                <div style={{ marginTop: 8, color: 'var(--text-secondary)', fontSize: 12 }}>
                  DOTS: <b>{Math.round(whatIf.dots)}</b> • Wilks: <b>{Math.round(whatIf.wilks)}</b>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <h2 style={{ marginTop: 22, marginBottom: 10 }}>All exercises (latest + 8‑week intelligence)</h2>
      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              <th>Exercise</th>
              <th>Week</th>
              <th style={{ textAlign: 'right' }}>Peak e1RM</th>
              <th style={{ textAlign: 'right' }}>BW</th>
              <th style={{ textAlign: 'right' }}>Rel</th>
              <th style={{ textAlign: 'right' }}>DOTS</th>
              <th style={{ textAlign: 'right' }}>Trend/wk</th>
              <th style={{ textAlign: 'right' }}>Eff</th>
              <th style={{ textAlign: 'right' }}>4w</th>
              <th style={{ textAlign: 'right' }}>8w</th>
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, 250).map((r) => (
              <tr key={r.exerciseName}>
                <td style={{ fontWeight: 800 }}>{r.exerciseName}</td>
                <td>{r.lastWeek}</td>
                <td style={{ textAlign: 'right' }}>{Math.round(r.lastPeakE1RM)}</td>
                <td style={{ textAlign: 'right' }}>{r.bwLb ? `${Math.round(r.bwLb)}` : '—'}</td>
                <td style={{ textAlign: 'right' }}>{r.relStrength ? r.relStrength.toFixed(2) : '—'}</td>
                <td style={{ textAlign: 'right' }}>{r.dots ? Math.round(r.dots) : '—'}</td>
                <td style={{ textAlign: 'right' }}>{r.trendPerWeek ? r.trendPerWeek.toFixed(1) : '—'}</td>
                <td style={{ textAlign: 'right' }}>{Number.isFinite(r.effLbPerLb) ? r.effLbPerLb.toFixed(2) : '—'}</td>
                <td style={{ textAlign: 'right' }}>{r.pred4w ? Math.round(r.pred4w) : '—'}</td>
                <td style={{ textAlign: 'right' }}>{r.pred8w ? Math.round(r.pred8w) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{ marginTop: 12, color: 'var(--text-muted)', fontSize: 12 }}>
        Eff = Δ(peak e1RM) / Δ(bodyweight) over the last 8 weeks (uses weekly points). Trend/wk uses linear regression over the last 8 weeks.
      </div>
    </div>
  );
}
