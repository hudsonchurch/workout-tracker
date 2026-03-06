'use client';

import { useState } from 'react';

export default function DeleteSetButton({ id }: { id: string }) {
  const [confirm, setConfirm] = useState(false);
  const [loading, setLoading] = useState(false);

  async function del() {
    setLoading(true);
    try {
      const res = await fetch('/api/delete-set', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Delete failed');
      // brute force refresh
      window.location.reload();
    } finally {
      setLoading(false);
    }
  }

  if (!confirm) {
    return (
      <button className="btn btn-danger btn-sm" onClick={() => setConfirm(true)} disabled={loading}>
        Delete
      </button>
    );
  }

  return (
    <span style={{ display: 'inline-flex', gap: 8, justifyContent: 'flex-end' }} className="delete-confirm">
      <button className="btn btn-secondary btn-sm" onClick={() => setConfirm(false)} disabled={loading}>
        Cancel
      </button>
      <button className="btn btn-danger btn-sm" onClick={del} disabled={loading}>
        Confirm
      </button>
    </span>
  );
}
