'use client';

import LineChart from './LineChart';

export default function LineChartClient({ points }: { points: { x: string; y: number }[] }) {
  return <LineChart points={points} />;
}
