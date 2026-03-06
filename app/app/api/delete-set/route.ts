import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const WORKSPACE = process.env.WORKSPACE_DIR || '/home/huddo/.openclaw/workspace';
const DATA_DIR = path.join(WORKSPACE, 'workout-tracker', 'data');
const MANUAL_CSV = path.join(DATA_DIR, 'manual.csv');

function ensureManualFile() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(MANUAL_CSV)) {
    fs.writeFileSync(
      MANUAL_CSV,
      'Id,App Version,Routine Name,Exercise Name,Exercise Type,Weight,Rep,Duration,Date\n',
      'utf8'
    );
  }
}

function parseCsvLine(line: string): string[] {
  // Minimal CSV parser for our own file (handles quotes)
  const out: string[] = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQ = false;
      } else {
        cur += ch;
      }
    } else {
      if (ch === ',') {
        out.push(cur);
        cur = '';
      } else if (ch === '"') {
        inQ = true;
      } else {
        cur += ch;
      }
    }
  }
  out.push(cur);
  return out;
}

function csvEscape(s: string) {
  if (s.includes(',') || s.includes('"') || s.includes('\n')) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function migrateHeaderIfNeeded() {
  ensureManualFile();
  const raw = fs.readFileSync(MANUAL_CSV, 'utf8');
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length);
  if (!lines.length) return;
  const header = lines[0];
  if (header.startsWith('Id,')) return;

  // Old header: App Version,Routine Name,...
  const newLines: string[] = [];
  newLines.push('Id,' + header);

  for (let i = 1; i < lines.length; i++) {
    const id = `migrated_${i}_${Date.now()}`;
    newLines.push(csvEscape(id) + ',' + lines[i]);
  }

  fs.writeFileSync(MANUAL_CSV, newLines.join('\n') + '\n', 'utf8');
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const id = String(body.id || '').trim();
  if (!id) return NextResponse.json({ ok: false, error: 'id is required' }, { status: 400 });

  migrateHeaderIfNeeded();

  const raw = fs.readFileSync(MANUAL_CSV, 'utf8');
  const lines = raw.split(/\r?\n/);
  if (lines.length <= 1) return NextResponse.json({ ok: true, deleted: 0 });

  const header = lines[0];
  const kept: string[] = [header];
  let deleted = 0;

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line || !line.trim()) continue;
    const cols = parseCsvLine(line);
    const rowId = String(cols[0] || '').trim();
    if (rowId === id) {
      deleted += 1;
      continue;
    }
    kept.push(line);
  }

  fs.writeFileSync(MANUAL_CSV, kept.join('\n') + '\n', 'utf8');
  return NextResponse.json({ ok: true, deleted });
}
