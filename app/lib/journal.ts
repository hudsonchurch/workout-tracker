import fs from 'fs';
import path from 'path';

export type JournalEntry = {
  id: string;
  createdAt: string; // ISO
  day: string; // YYYY-MM-DD (LA)
  text: string;
};

function laYmd(d: Date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value;
  return { y: get('year')!, m: get('month')!, d: get('day')! };
}

export function laDayKey(d: Date) {
  const { y, m, d: dd } = laYmd(d);
  return `${y}-${m}-${dd}`;
}

export function journalPath() {
  const workspace = process.env.WORKSPACE_DIR || path.join(process.env.HOME || '', '.openclaw', 'workspace');
  return path.join(workspace, 'workout-tracker', 'data', 'journal.json');
}

export function loadJournal(): JournalEntry[] {
  const p = journalPath();
  if (!fs.existsSync(p)) return [];
  try {
    const raw = fs.readFileSync(p, 'utf8');
    const j = JSON.parse(raw);
    const entries: JournalEntry[] = Array.isArray(j) ? j : j.entries || [];
    return entries
      .filter((e) => e && typeof e.text === 'string')
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  } catch {
    return [];
  }
}

export function addJournalEntry(text: string): JournalEntry {
  const now = new Date();
  const entry: JournalEntry = {
    id: `${now.getTime()}`,
    createdAt: now.toISOString(),
    day: laDayKey(now),
    text: text.trim(),
  };

  const existing = loadJournal();
  const next = [entry, ...existing];
  const p = journalPath();
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify({ entries: next }, null, 2));
  return entry;
}
