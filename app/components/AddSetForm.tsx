'use client';

import { useState } from 'react';

export default function AddSetForm({
  onAdded,
  defaultExerciseName,
  mode = 'full',
}: {
  onAdded?: () => void;
  defaultExerciseName?: string;
  mode?: 'full' | 'quick';
}) {
  const [routineName, setRoutineName] = useState('manual');
  const [exerciseName, setExerciseName] = useState(defaultExerciseName || '');
  const [weight, setWeight] = useState<number>(0);
  const [rep, setRep] = useState<number>(0);
  const [useNow, setUseNow] = useState(true);
  const [dateLocal, setDateLocal] = useState<string>('');
  const [status, setStatus] = useState<string>('');

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div>
          <div style={{ fontWeight: 900, fontSize: 16 }}>Add set</div>
          <div style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 2 }}>Fast logging. Manual entries can be deleted later.</div>
        </div>
      </div>

      <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        {mode === 'full' ? (
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
            Routine
            <input className="input" value={routineName} onChange={(e) => setRoutineName(e.target.value)} />
          </label>
        ) : (
          <div />
        )}

        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
          Exercise
          <input className="input" value={exerciseName} onChange={(e) => setExerciseName(e.target.value)} placeholder="e.g. Bench Press" />
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
          Weight (lbs)
          <input className="input" type="number" value={weight} onChange={(e) => setWeight(Number(e.target.value))} />
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
          Reps
          <input className="input" type="number" value={rep} onChange={(e) => setRep(Number(e.target.value))} />
        </label>

        <label style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
          Time
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, color: 'var(--text-secondary)' }}>
              <input type="checkbox" checked={useNow} onChange={(e) => setUseNow(e.target.checked)} />
              Now
            </label>
            {!useNow ? (
              <input
                className="input"
                type="datetime-local"
                value={dateLocal}
                onChange={(e) => setDateLocal(e.target.value)}
                style={{ maxWidth: 260 }}
              />
            ) : null}
          </div>
        </label>
      </div>

      <div style={{ marginTop: 12, display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
        <button
          className="btn btn-primary"
          onClick={async () => {
            setStatus('Saving…');
            const date = useNow
              ? new Date().toISOString()
              : dateLocal
                ? new Date(dateLocal).toISOString()
                : new Date().toISOString();

            const res = await fetch('/api/add-set', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ routineName, exerciseName, weight, rep, date }),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.ok) {
              setStatus(`Error: ${json.error || res.status}`);
              return;
            }
            setStatus('Saved');
            setExerciseName('');
            setWeight(0);
            setRep(0);
            setUseNow(true);
            setDateLocal('');
            onAdded?.();
            setTimeout(() => setStatus(''), 2000);
          }}
        >
          Add set
        </button>
      </div>

      {status ? <div style={{ marginTop: 10, fontSize: 12, color: 'var(--text-secondary)' }}>{status}</div> : null}
    </div>
  );
}
