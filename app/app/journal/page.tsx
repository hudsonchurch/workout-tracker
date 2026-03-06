import Link from 'next/link';
import { loadJournal } from '../../lib/journal';
import JournalComposerClient from '../../components/JournalComposerClient';

export const dynamic = 'force-dynamic';

export default function JournalPage() {
  const entries = loadJournal();

  return (
    <div style={{ padding: 18, maxWidth: 900, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>Journal</h1>
        <Link href="/" style={{ color: 'rgba(255,255,255,0.7)' }}>
          ← Home
        </Link>
      </div>

      <p style={{ marginTop: 8, marginBottom: 12, color: 'rgba(255,255,255,0.65)' }}>
        Quick entries. Keep it raw.
      </p>

      <JournalComposerClient />

      <div style={{ marginTop: 14 }}>
        {entries.length === 0 ? (
          <div style={{ color: 'rgba(255,255,255,0.6)' }}>No entries yet.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {entries.map((e) => (
              <div
                key={e.id}
                style={{
                  padding: 12,
                  borderRadius: 16,
                  border: '1px solid rgba(255,255,255,0.08)',
                  background: 'rgba(255,255,255,0.02)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                  <div style={{ fontWeight: 700 }}>{e.day}</div>
                  <div style={{ color: 'rgba(255,255,255,0.5)', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 12 }}>
                    {new Date(e.createdAt).toLocaleString()}
                  </div>
                </div>
                <div style={{ marginTop: 8, whiteSpace: 'pre-wrap', lineHeight: 1.4 }}>{e.text}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
