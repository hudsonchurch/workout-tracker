import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// We keep the original export CSV read-only and append manual sets to a separate CSV.
const WORKSPACE = process.env.WORKSPACE_DIR || '/home/huddo/.openclaw/workspace';
const DATA_DIR = path.join(WORKSPACE, 'workout-tracker', 'data');
const MANUAL_CSV = path.join(DATA_DIR, 'manual.csv');

function ensureHeader() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(MANUAL_CSV)) {
    fs.writeFileSync(
      MANUAL_CSV,
      'Id,App Version,Routine Name,Exercise Name,Exercise Type,Weight,Rep,Duration,Date\n',
      'utf8'
    );
    return;
  }

  // If header is old format, migrate in-place by adding Id column + generated ids.
  const raw = fs.readFileSync(MANUAL_CSV, 'utf8');
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length);
  if (!lines.length) return;
  const header = lines[0];
  if (header.startsWith('Id,')) return;

  const newLines: string[] = [];
  newLines.push('Id,' + header);
  for (let i = 1; i < lines.length; i++) {
    const id = `migrated_${i}_${Date.now()}`;
    newLines.push(id + ',' + lines[i]);
  }
  fs.writeFileSync(MANUAL_CSV, newLines.join('\n') + '\n', 'utf8');
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));

  const routineName = String(body.routineName || '').trim();
  const exerciseName = String(body.exerciseName || '').trim();
  const weight = Number(body.weight || 0);
  const rep = Number(body.rep || 0);
  const date = String(body.date || '').trim();

  if (!exerciseName || !date) {
    return NextResponse.json({ ok: false, error: 'exerciseName and date are required' }, { status: 400 });
  }

  ensureHeader();

  const id = `m_${Date.now()}_${Math.random().toString(16).slice(2)}`;

  const row = [
    id,
    'manual',
    routineName || 'manual',
    exerciseName,
    'WEIGHT_BASED',
    String(weight),
    String(rep),
    '0',
    date,
  ]
    .map((v) => {
      const s = String(v);
      return s.includes(',') ? `"${s.replace(/"/g, '""')}"` : s;
    })
    .join(',');

  fs.appendFileSync(MANUAL_CSV, row + '\n', 'utf8');
  return NextResponse.json({ ok: true });
}
