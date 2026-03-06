'use client';

import { useState } from 'react';
import AddSetForm from './AddSetForm';

export default function QuickLogClient() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button className="btn btn-primary" onClick={() => setOpen(true)}>
        + Quick log
      </button>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            zIndex: 50,
          }}
          onClick={() => setOpen(false)}
        >
          <div
            className="card"
            style={{ width: 'min(720px, 100%)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <div>
                <div style={{ fontWeight: 900, fontSize: 16 }}>Quick log</div>
                <div style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 2 }}>Log a set without leaving the dashboard.</div>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>

            <div style={{ marginTop: 12 }}>
              <AddSetForm
                mode="quick"
                onAdded={() => {
                  // close on success; dashboard refresh happens via form
                  setOpen(false);
                }}
              />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
