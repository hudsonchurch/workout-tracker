'use client';

import { useState } from 'react';
import HoverLineChart from './HoverLineChart';

type Pt = { x: string; y: number };

export default function WeightChartCardClient({
  points,
  forecastDays,
}: {
  points: Pt[];
  forecastDays: number;
}) {
  const [dotsOnly, setDotsOnly] = useState(false);

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ fontWeight: 900 }}>Weight trend (raw + smoothed + prediction)</div>
        <button className="btn btn-secondary btn-sm" onClick={() => setDotsOnly((v) => !v)}>
          {dotsOnly ? 'Show line' : 'Dots only'}
        </button>
      </div>

      <div style={{ marginTop: 10 }}>
        <HoverLineChart
          points={points}
          height={240}
          stroke="#60a5fa"
          rawOpacity={0.28}
          showRawLine
          showDotsOnly={dotsOnly}
          label="lb"
          smooth
          smoothStroke="rgba(34,197,94,0.95)"
          forecastDays={forecastDays}
          forecastStroke="rgba(34,197,94,0.95)"
        />
      </div>
    </div>
  );
}
