'use client';

import { useMemo, useRef, useState } from 'react';

type Pt = { x: string; y: number };

type Series = {
  key: string;
  label?: string;
  color: string;
  points: Pt[];
};

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

export default function MultiLineChart({
  series,
  height = 120,
  interactive = true,
  showExtremaLabels = false,
}: {
  series: Series[];
  height?: number;
  interactive?: boolean;
  showExtremaLabels?: boolean;
}) {
  const w = 600;
  const h = height;
  const padX = 10;
  const padBottom = 10;

  // Reserve space at the top for the hover bubble so it never intersects the graph.
  // (SVG can’t render outside its viewBox, so we keep the bubble *inside* and shift the plot down.)
  const bubbleReserve = interactive ? 96 : 0;
  const padTop = 10 + bubbleReserve;

  const { cleaned, paths, minY, maxY, span, minPoint, maxPoint } = useMemo(() => {
    const cleaned = series
      .map((s) => ({ ...s, points: (s.points || []).filter((p) => Number.isFinite(p.y)) }))
      .filter((s) => s.points.length >= 2);

    if (!cleaned.length) {
      return {
        cleaned,
        paths: [] as { key: string; d: string; color: string }[],
        minY: 0,
        maxY: 0,
        span: 1,
        minPoint: null as null | { i: number; y: number },
        maxPoint: null as null | { i: number; y: number },
      };
    }

    const allY = cleaned.flatMap((s) => s.points.map((p) => p.y));
    const minY = Math.min(...allY);
    const maxY = Math.max(...allY);
    const span = maxY - minY || 1;

    // for min/max labels, use the first series as reference for index positions
    const refPts = cleaned[0].points;
    let minPoint = { i: 0, y: refPts[0].y };
    let maxPoint = { i: 0, y: refPts[0].y };
    for (let i = 0; i < refPts.length; i++) {
      const y = refPts[i].y;
      if (y < minPoint.y) minPoint = { i, y };
      if (y > maxPoint.y) maxPoint = { i, y };
    }

    const paths = cleaned.map((s) => {
      const pts = s.points;
      const d = pts
        .map((p, i) => {
          const x = padX + (i * (w - padX * 2)) / (pts.length - 1);
          const y = padTop + (1 - (p.y - minY) / span) * (h - padBottom - padTop);
          return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
        })
        .join(' ');
      return { key: s.key, d, color: s.color };
    });

    return { cleaned, paths, minY, maxY, span, minPoint, maxPoint };
  }, [series, h]);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const refLen = cleaned[0]?.points?.length || 0;

  function idxToX(i: number) {
    if (refLen < 2) return padX;
    return padX + (i * (w - padX * 2)) / (refLen - 1);
  }
  function yToY(y: number) {
    return padTop + (1 - (y - minY) / span) * (h - padBottom - padTop);
  }

  function onMove(e: React.PointerEvent) {
    const el = svgRef.current;
    if (!el || refLen < 2) return;
    const rect = el.getBoundingClientRect();
    const xPx = e.clientX - rect.left;
    // convert mouse x into SVG coords, then account for chart padding so the index aligns near the plotted line
    const xSvg = clamp((xPx / rect.width) * w, 0, w);
    const t = clamp((xSvg - padX) / (w - padX * 2), 0, 1);
    const idx = Math.round(t * (refLen - 1));
    setHoverIdx(clamp(idx, 0, refLen - 1));
  }

  function onLeave() {
    setHoverIdx(null);
  }

  if (!paths.length) {
    return <div style={{ color: '#888', fontSize: 12 }}>Not enough data to chart yet.</div>;
  }

  const idx = hoverIdx;
  const hoverX = idx !== null ? idxToX(idx) : null;

  // tooltip values
  const tooltip =
    idx !== null
      ? cleaned
          .map((s) => ({
            key: s.key,
            color: s.color,
            y: s.points[idx]?.y,
            x: s.points[idx]?.x,
          }))
          .filter((t) => Number.isFinite(t.y))
      : [];

  return (
    <div style={{ width: '100%', position: 'relative' }}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        height={h}
        style={{ display: 'block', touchAction: 'none' }}
        // Support both pointer + mouse events (some browsers/SVG combos can be flaky with pointer events).
        onPointerMove={interactive ? onMove : undefined}
        onPointerLeave={interactive ? onLeave : undefined}
        onPointerDown={interactive ? onMove : undefined}
        onMouseMove={interactive ? (onMove as any) : undefined}
        onMouseLeave={interactive ? onLeave : undefined}
        onTouchMove={interactive ? (onMove as any) : undefined}
        onTouchEnd={interactive ? onLeave : undefined}
      >
        {paths.map((p) => (
          <path key={p.key} d={p.d} fill="none" stroke={p.color} strokeWidth="2" opacity={0.95} />
        ))}

        {/* min/max labels (for the reference series) */}
        {showExtremaLabels && minPoint ? (
          <text x={idxToX(minPoint.i) + 4} y={yToY(minPoint.y) - 6} fontSize={10} fill="#9ca3af">
            min
          </text>
        ) : null}
        {showExtremaLabels && maxPoint ? (
          <text x={idxToX(maxPoint.i) + 4} y={yToY(maxPoint.y) - 6} fontSize={10} fill="#9ca3af">
            max
          </text>
        ) : null}

        {/* hover crosshair + dots */}
        {interactive && idx !== null && hoverX !== null ? (
          <g>
            <line x1={hoverX} y1={padTop} x2={hoverX} y2={h - padBottom} stroke="#6b7280" strokeWidth={1} opacity={0.35} />
            {tooltip.map((t) => {
              const yy = yToY(t.y as number);
              return <circle key={t.key} cx={hoverX} cy={yy} r={4} fill={t.color} stroke="#0a0a0c" strokeWidth={1.2} />;
            })}
          </g>
        ) : null}
        {/* svg hover bubble (not clipped by table overflow) */}
        {interactive && idx !== null && tooltip.length && hoverX !== null ? (
          (() => {
            // Bubble shows big primary value, and (when multiple series are on) shows the rest as a colored list.
            const primary = tooltip[0];
            const value = Number.isFinite(primary?.y as any) ? (primary.y as number).toFixed(0) : '';

            const bubbleW = 280;
            const extraRows = Math.max(0, tooltip.length - 1);
            const bubbleH = extraRows ? 96 + extraRows * 22 : 90;

            const bx = clamp(hoverX, padX + bubbleW / 2, w - padX - bubbleW / 2);
            const by = 6; // sits in the reserved top area (no intersection)

            return (
              <g>
                <g transform={`translate(${bx - bubbleW / 2}, ${by})`}>
                  <rect
                    x={0}
                    y={0}
                    width={bubbleW}
                    height={bubbleH}
                    rx={14}
                    fill="rgba(10,10,12,0.92)"
                    stroke="rgba(255,255,255,0.10)"
                    strokeWidth={1}
                  />
                  {/* label removed (redundant in this UI) */}
                  <text
                    x={16}
                    y={66}
                    fontSize={52}
                    fontWeight={950}
                    fill="#ffffff"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {value}
                  </text>

                  {/* series indicator dots */}
                  <circle cx={bubbleW - 26} cy={26} r={9} fill={primary.color} opacity={0.98} />
                  {tooltip.length > 1 ? (
                    <circle cx={bubbleW - 26} cy={26} r={14} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={1} />
                  ) : null}

                  {/* when multiple overlays are on, show the rest as a small legend */}
                  {tooltip.length > 1 ? (
                    <g>
                      {tooltip.slice(0, 4).map((t, i) => {
                        const y = 84 + i * 20;
                        return (
                          <g key={t.key}>
                            <circle cx={18} cy={y - 5} r={5} fill={t.color} opacity={0.95} />
                            <text x={30} y={y} fontSize={11} fill="#9ca3af" fontFamily="ui-sans-serif, system-ui">
                              {t.key}
                            </text>
                            <text x={bubbleW - 16} y={y} textAnchor="end" fontSize={13} fontWeight={800} fill="#e5e7eb" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace">
                              {Number.isFinite(t.y as any) ? (t.y as number).toFixed(0) : ''}
                            </text>
                          </g>
                        );
                      })}
                    </g>
                  ) : null}
                </g>
              </g>
            );
          })()
        ) : null}
      </svg>
    </div>
  );
}
