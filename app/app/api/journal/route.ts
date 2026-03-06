import { NextResponse } from 'next/server';
import { addJournalEntry, loadJournal } from '../../../lib/journal';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ entries: loadJournal() });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const text = String(body?.text || '').trim();
  if (!text) return NextResponse.json({ error: 'Missing text' }, { status: 400 });
  const entry = addJournalEntry(text);
  return NextResponse.json({ entry });
}
