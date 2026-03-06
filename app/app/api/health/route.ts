import { NextResponse } from 'next/server';
import { loadWorkouts } from '../../../lib/workouts';

export const dynamic = 'force-dynamic';

export async function GET() {
  const startedAt = Date.now();
  const rows = loadWorkouts();
  const tookMs = Date.now() - startedAt;

  const mostRecent = rows.map((r) => r.date).sort((a, b) => (a < b ? 1 : -1))[0] || null;

  return NextResponse.json({ ok: true, rows: rows.length, mostRecent, tookMs });
}
