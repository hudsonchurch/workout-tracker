import { NextResponse } from 'next/server';
import { loadWorkouts } from '../../../lib/workouts';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const format = (searchParams.get('format') || 'json').toLowerCase();

  const rows = loadWorkouts();

  if (format === 'csv') {
    const header = ['appVersion', 'routineName', 'exerciseName', 'exerciseType', 'weight', 'rep', 'duration', 'date'];
    const lines = [header.join(',')];
    for (const r of rows) {
      const vals = header.map((k) => {
        const s = String((r as any)[k] ?? '');
        return s.includes(',') || s.includes('"') || s.includes('\n') ? '"' + s.replace(/"/g, '""') + '"' : s;
      });
      lines.push(vals.join(','));
    }
    return new NextResponse(lines.join('\n'), {
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': 'attachment; filename="workouts-merged.csv"',
      },
    });
  }

  return NextResponse.json({ ok: true, rows });
}
