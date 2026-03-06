'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

export default function ExerciseBrowserClient({ exercises }: { exercises: string[] }) {
  const [q, setQ] = useState('');

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return exercises;
    return exercises.filter((e) => e.toLowerCase().includes(query));
  }, [exercises, q]);

  return (
    <div>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={`Search ${exercises.length} exercises…`}
        style={{
          width: '100%',
          padding: '8px 10px',
          borderRadius: 10,
          border: '1px solid #ddd',
          fontSize: 13,
          outline: 'none',
        }}
      />

      <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6, maxHeight: '65vh', overflow: 'auto' }}>
        {filtered.slice(0, 400).map((name) => (
          <Link key={name} href={`/exercise/${encodeURIComponent(name)}`} style={{ textDecoration: 'none' }}>
            {name}
          </Link>
        ))}
        {filtered.length > 400 ? (
          <div style={{ color: '#666', fontSize: 12, marginTop: 6 }}>
            Showing first 400 matches. Tighten your search to see more.
          </div>
        ) : null}
      </div>
    </div>
  );
}
