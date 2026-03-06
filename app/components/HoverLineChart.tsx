'use client';

import { useLayoutEffect, useMemo, useRef, useState } from 'react';

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

export default function HoverLineChart({
  points,
  height = 180,
  stroke = '#22c55e',
  label,
  smooth,
  smoothStroke = 'rgba(34,197,94,0.9)',
  forecastDays = 0,
  forecastStroke = 'rgba(34,197,94,0.9)',
  showRawLine = true,
  showDotsOnly = false,
  rawOpacity = 0.95,
}: {
  points: { x: string; y: number }[];
  height?: number;
  stroke?: string;
  label?: string;
  // Optional: smoothed trend line + forecast extension
  smooth?: boolean;
  smoothStroke?: string;
  forecastDays?: number;
  forecastStroke?: string;
  // Display toggles
  showRawLine?: boolean;
  showDotsOnly?: boolean;
  rawOpacity?: number;
}) {
  const h = height;
  const padX = 10;
  const padBottom = 10;
  const bubbleReserve = 64; // reserved area inside the chart (so hover label never covers the line)
  const padTop = 10 + bubbleReserve;

  // Responsive width (so we can fill the container without distorting circles/strokes)
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [w, setW] = useState(1200);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      const next = Math.max(320, Math.round(rect.width));
      setW(next);
    };

    // measure ASAP (before paint when possible)
    measure();
    // and again next frame to catch late layout
    requestAnimationFrame(measure);

    const ro = new ResizeObserver(measure);
    ro.observe(el);

    return () => ro.disconnect();
  }, []);


  const {
    pts,
    d,
    minY,
    maxY,
    span,
    minIdx,
    maxIdx,
    minT,
    maxT,
    xs,
    dSmooth,
    dForecast,
    forecastEndT,
    hoverAll,
  } = useMemo(() => {
    // De-dupe by timestamp so we never draw vertical "teleport" lines.
    const raw = (points || []).filter((p) => Number.isFinite(p.y));
    const byT = new Map<number, { x: string; y: number }>();
    for (const p of raw) {
      const t = new Date(p.x).getTime();
      if (!Number.isFinite(t)) continue;
      byT.set(t, { x: p.x, y: p.y }); // last wins
    }
    const pts = Array.from(byT.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([, v]) => v);

    if (pts.length < 2) {
      return {
        pts,
        d: '',
        minY: 0,
        maxY: 0,
        span: 1,
        minIdx: 0,
        maxIdx: 0,
        minT: 0,
        maxT: 1,
        xs: [] as number[],
        dSmooth: '',
        dForecast: '',
        forecastEndT: 1,
        hoverAll: { xs: [] as number[], pts: [] as { x: string; y: number; predicted?: boolean }[] },
      };
    }

    const ys = pts.map((p) => p.y);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const span = maxY - minY || 1;

    const ts = pts.map((p) => new Date(p.x).getTime());
    const goodTs = ts.map((t, i) => (Number.isFinite(t) ? t : i));
    const minT = Math.min(...goodTs);
    const maxT0 = Math.max(...goodTs);

    // Forecast extends timeline to keep x-scale consistent
    const forecastEndT = forecastDays > 0 ? maxT0 + forecastDays * 86400000 : maxT0;
    const tSpan = forecastEndT - minT || 1;

    let minIdx = 0;
    let maxIdx = 0;
    for (let i = 0; i < pts.length; i++) {
      if (pts[i].y < pts[minIdx].y) minIdx = i;
      if (pts[i].y > pts[maxIdx].y) maxIdx = i;
    }

    const xs = goodTs.map((t) => padX + ((t - minT) / tSpan) * (w - padX * 2));

    function monotonePath(pts: { x: number; y: number }[]) {
      // Monotone cubic interpolation in x (prevents backward/overshoot loops)
      if (pts.length < 2) return '';
      if (pts.length === 2) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} L ${pts[1].x.toFixed(1)} ${pts[1].y.toFixed(1)}`;

      const n = pts.length;
      const dx: number[] = [];
      const dy: number[] = [];
      const m: number[] = [];
      for (let i = 0; i < n - 1; i++) {
        dx[i] = pts[i + 1].x - pts[i].x;
        dy[i] = pts[i + 1].y - pts[i].y;
        m[i] = dy[i] / (dx[i] || 1);
      }

      const t: number[] = new Array(n).fill(0);
      t[0] = m[0];
      t[n - 1] = m[n - 2];
      for (let i = 1; i < n - 1; i++) {
        if (m[i - 1] * m[i] <= 0) {
          t[i] = 0;
        } else {
          t[i] = (m[i - 1] + m[i]) / 2;
        }
      }

      // Fritsch-Carlson adjustment
      for (let i = 0; i < n - 1; i++) {
        if (m[i] === 0) {
          t[i] = 0;
          t[i + 1] = 0;
          continue;
        }
        const a = t[i] / m[i];
        const b = t[i + 1] / m[i];
        const s = a * a + b * b;
        if (s > 9) {
          const k = 3 / Math.sqrt(s);
          t[i] = k * a * m[i];
          t[i + 1] = k * b * m[i];
        }
      }

      let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
      for (let i = 0; i < n - 1; i++) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        const h = dx[i] || 1;
        const c1x = p0.x + h / 3;
        const c1y = p0.y + (t[i] * h) / 3;
        const c2x = p1.x - h / 3;
        const c2y = p1.y - (t[i + 1] * h) / 3;
        d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
      }
      return d;
    }

    // Smoothed line: EMA values, then a monotone cubic through them (curvy, no backward loops)
    let dSmooth = '';
    if (smooth) {
      const alpha = 0.22;
      let ema = pts[0].y;
      const smoothPts = pts.map((p, i) => {
        ema = i === 0 ? p.y : alpha * p.y + (1 - alpha) * ema;
        const x = xs[i];
        const y = padTop + (1 - (ema - minY) / span) * (h - padBottom - padTop);
        return { x, y };
      });
      dSmooth = monotonePath(smoothPts);
    }

    // Forecast (simple linear regression on last N points) — generates hoverable future points
    let dForecast = '';
    const forecastHover: { x: string; y: number; predicted?: boolean }[] = [];
    const forecastXs: number[] = [];
    if (forecastDays > 0) {
      // Fit only on the last ~2 weeks so it reflects current momentum
      const cutoffT = goodTs[goodTs.length - 1] - 14 * 86400000;
      let start = 0;
      for (let i = goodTs.length - 1; i >= 0; i--) {
        if (goodTs[i] < cutoffT) { start = i + 1; break; }
      }
      // ensure minimum points
      start = Math.max(0, Math.min(start, pts.length - 2));

      const xsT = goodTs.slice(start);
      // Use smoothed weights for regression so prediction reflects "true weight" more than water noise
      const alphaFit = 0.22;
      let emaFit = pts[0].y;
      const smoothAll = pts.map((p, i) => {
        emaFit = i === 0 ? p.y : alphaFit * p.y + (1 - alphaFit) * emaFit;
        return emaFit;
      });
      const ysW = smoothAll.slice(start);
      const n = xsT.length;
      const mx = xsT.reduce((s, v) => s + v, 0) / n;
      const my = ysW.reduce((s, v) => s + v, 0) / n;
      let num = 0,
        den = 0;
      for (let i = 0; i < n; i++) {
        const a = xsT[i] - mx;
        num += a * (ysW[i] - my);
        den += a * a;
      }
      const slope = den ? num / den : 0; // units per ms
      const lastT = goodTs[goodTs.length - 1];
      // start forecast from the smoothed value so the dotted line connects to the green line
      const lastY = smooth ? (() => {
        const alpha = 0.22;
        let ema = pts[0].y;
        for (let i = 1; i < pts.length; i++) ema = alpha * pts[i].y + (1 - alpha) * ema;
        return ema;
      })() : pts[pts.length - 1].y;

      const steps = forecastDays; // 1 per day
      for (let i = 1; i <= steps; i++) {
        const t = lastT + i * 86400000;
        const y = lastY + slope * (t - lastT);
        const x = padX + ((t - minT) / tSpan) * (w - padX * 2);
        forecastXs.push(x);
        const iso = new Date(t).toISOString().slice(0, 10);
        forecastHover.push({ x: iso, y, predicted: true });
      }

      // draw dotted forecast starting from last real point
      const lastX = xs[xs.length - 1];
      const lastYpx = padTop + (1 - (lastY - minY) / span) * (h - padBottom - padTop);
      const linePts = [{ x: lastX, y: lastYpx }, ...forecastHover.map((p, i) => ({ x: forecastXs[i], y: padTop + (1 - (p.y - minY) / span) * (h - padBottom - padTop) }))];
      dForecast = linePts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    }

    const d = pts
      .map((p, i) => {
        const x = xs[i];
        const y = padTop + (1 - (p.y - minY) / span) * (h - padBottom - padTop);
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');

    const maxT = maxT0;

    // Hoverable points include forecast points (if any)
    const hoverAll = {
      pts: [...pts, ...forecastHover],
      xs: [...xs, ...forecastXs],
    };

    return { pts, d, minY, maxY, span, minIdx, maxIdx, minT, maxT, xs, dSmooth, dForecast, forecastEndT, hoverAll };
  }, [points, h, w, smooth, forecastDays]);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  function idxToX(i: number) {
    return xs[i] ?? padX;
  }
  function yToY(y: number) {
    return padTop + (1 - (y - minY) / span) * (h - padBottom - padTop);
  }

  function onMove(e: React.PointerEvent | React.MouseEvent | React.TouchEvent) {
    const el = svgRef.current;
    if (!el || pts.length < 2) return;
    const rect = el.getBoundingClientRect();

    const clientX =
      'clientX' in e
        ? (e as any).clientX
        : (e as any).touches?.[0]?.clientX ?? (e as any).changedTouches?.[0]?.clientX;
    if (!Number.isFinite(clientX)) return;

    const xPx = clientX - rect.left;
    const xSvg = clamp((xPx / rect.width) * w, 0, w);

    // Find nearest point by time-based x positions (including forecast points)
    const X = hoverAll.xs;
    if (!X.length) return;
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < X.length; i++) {
      const d = Math.abs(X[i] - xSvg);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    setHoverIdx(best);
  }

  if (!d) return <div style={{ color: '#888', fontSize: 12 }}>Not enough data to chart yet.</div>;

  const i = hoverIdx;
  const allPts = hoverAll.pts;
  const allXs = hoverAll.xs;

  const hx = i !== null ? (allXs[i] ?? null) : null;
  const hy = i !== null ? yToY(allPts[i]?.y ?? 0) : null;

  return (
    <div ref={wrapRef} style={{ width: '100%', position: 'relative' }}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        height={h}
        style={{ display: 'block', touchAction: 'none' }}
        onPointerMove={onMove as any}
        onPointerDown={onMove as any}
        onPointerLeave={() => setHoverIdx(null)}
        onMouseMove={onMove as any}
        onMouseLeave={() => setHoverIdx(null)}
        onTouchMove={onMove as any}
        onTouchEnd={() => setHoverIdx(null)}
      >
        {/* raw line */}
        {showRawLine && !showDotsOnly ? <path d={d} fill="none" stroke={stroke} strokeWidth={2.2} opacity={rawOpacity} /> : null}

        {/* raw dots */}
        {showDotsOnly
          ? pts.map((p, idx) => {
              const cx = xs[idx];
              const cy = padTop + (1 - (p.y - minY) / span) * (h - padBottom - padTop);
              return <circle key={idx} cx={cx} cy={cy} r={3.2} fill={stroke} opacity={0.55} />;
            })
          : null}

        {/* smoothed trend */}
        {dSmooth ? <path d={dSmooth} fill="none" stroke={smoothStroke} strokeWidth={2.2} opacity={0.9} /> : null}

        {/* forecast (dotted) */}
        {dForecast ? <path d={dForecast} fill="none" stroke={forecastStroke} strokeWidth={2.2} strokeDasharray="5 6" opacity={0.9} /> : null}

        {/* min/max markers removed to avoid SVG text stretching; shown below as normal text */}

        {/* hover */}
        {i !== null && hx !== null && hy !== null ? (
          <g>
            <line x1={hx} y1={padTop} x2={hx} y2={h - padBottom} stroke="#6b7280" strokeWidth={1} opacity={0.35} />
            <circle cx={hx} cy={hy} r={4.5} fill={(allPts[i] as any)?.predicted ? forecastStroke : stroke} stroke="#0a0a0c" strokeWidth={1.2} />
          </g>
        ) : null}

        {/* hover bubble in reserved top area */}
        {i !== null && hx !== null ? (
          <g>
            <g transform={`translate(${clamp(hx, padX + 140, w - padX - 140) - 140}, 6)`}>
              <rect x={0} y={0} width={280} height={56} rx={14} fill="rgba(10,10,12,0.92)" stroke="rgba(255,255,255,0.10)" strokeWidth={1} />
              <text x={14} y={22} fontSize={11} fill="#9ca3af" fontFamily="ui-sans-serif, system-ui">
                {allPts[i]?.x}
              </text>
              <text x={14} y={48} fontSize={28} fontWeight={950} fill="#ffffff" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace">
                {(allPts[i]?.y ?? 0).toFixed(0)}{label ? ` ${label}` : ''}{(allPts[i] as any)?.predicted ? ' (pred)' : ''}
              </text>
              <circle cx={280 - 22} cy={22} r={8} fill={(allPts[i] as any)?.predicted ? forecastStroke : stroke} opacity={0.95} />
            </g>
          </g>
        ) : null}
      </svg>

      {/* hover bubble is rendered inside the SVG reserved top area */}
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#777', marginTop: 6 }}>
        <span>min {minY.toFixed(1)}</span>
        <span>{smooth ? 'trend + forecast' : ''}</span>
        <span>max {maxY.toFixed(1)}</span>
      </div>
    </div>
  );
}
