'use client';

import { useState } from 'react';

export default function JournalComposerClient() {
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  return (
    <div
      style={{
        background: 'rgba(255,255,255,0.03)',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: 16,
        padding: 12,
      }}
    >
      <textarea
        name="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Write a quick entry…"
        rows={5}
        style={{
          width: '100%',
          resize: 'vertical',
          background: 'rgba(0,0,0,0.25)',
          color: 'white',
          border: '1px solid rgba(255,255,255,0.10)',
          borderRadius: 12,
          padding: 10,
          outline: 'none',
        }}
      />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, gap: 12 }}>
        <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12 }}>{err ? err : ' '}</div>
        <button
          type="button"
          disabled={saving || !text.trim()}
          onClick={async () => {
            try {
              setSaving(true);
              setErr(null);
              const res = await fetch('/api/journal', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ text }),
              });
              if (!res.ok) {
                const j = await res.json().catch(() => ({}));
                throw new Error(j?.error || `Save failed (${res.status})`);
              }
              setText('');
              location.reload();
            } catch (e: any) {
              setErr(e?.message || 'Save failed');
            } finally {
              setSaving(false);
            }
          }}
          style={{
            padding: '8px 12px',
            borderRadius: 12,
            background: 'rgba(52,211,153,0.20)',
            border: '1px solid rgba(52,211,153,0.45)',
            color: 'white',
            fontWeight: 600,
            opacity: saving ? 0.7 : 1,
          }}
        >
          {saving ? 'Saving…' : 'Save entry'}
        </button>
      </div>
    </div>
  );
}
