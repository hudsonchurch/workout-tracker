'use client';

import MultiLineChart from './MultiLineChart';

export default function MultiLineChartClient({
  series,
  height,
  interactive,
  showExtremaLabels,
}: {
  series: { key: string; color: string; points: { x: string; y: number }[] }[];
  height?: number;
  interactive?: boolean;
  showExtremaLabels?: boolean;
}) {
  return (
    <MultiLineChart
      series={series}
      height={height}
      interactive={interactive}
      showExtremaLabels={showExtremaLabels}
    />
  );
}
