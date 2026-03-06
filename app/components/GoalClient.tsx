'use client';

import { useEffect, useMemo, useState } from 'react';

type Goal = {
  exerciseName: string;
  targetWeight?: number;
  targetReps?: number;
  targetEst1RM?: number;
};

function pct(n: number, d: number) {
  if (!d) return 0;
  return Math.max(0, Math.min(100, Math.round((n / d) * 100)));
}

export default function GoalClient({
  exerciseName,
  bestWeight,
  bestReps,
  bestEst1RM,
}: {
  exerciseName: string;
  bestWeight: number;
  bestReps: number;
  bestEst1RM: number;
}) {
  const [goal, setGoal] = useState<Goal | null>(null);
  const [loading, setLoading] = useState(false);
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('');
  const [est1rm, setEst1rm] = useState('');

  async function refresh() {
    const res = await fetch(`/api/goals?exercise=${encodeURIComponent(exerciseName)}`, { cache: 'no-store' });
    const data = await res.json();
    setGoal(data.goal || null);
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exerciseName]);

  useEffect(() => {
    if (!goal) return;
    setWeight(goal.targetWeight != null ? String(goal.targetWeight) : '');
    setReps(goal.targetReps != null ? String(goal.targetReps) : '');
    setEst1rm(goal.targetEst1RM != null ? String(goal.targetEst1RM) : '');
  }, [goal]);

  const status = useMemo(() => {
    if (!goal) return null;
    const tw = goal.targetWeight || 0;
    const tr = goal.targetReps || 0;
    const t1 = goal.targetEst1RM || 0;

    const pWeight = tw ? pct(bestWeight, tw) : 0;
    const pReps = tr ? pct(bestReps, tr) : 0;
    const p1rm = t1 ? pct(bestEst1RM, t1) : 0;

    const achieved = (tw && bestWeight >= tw) || (tr && bestReps >= tr) || (t1 && bestEst1RM >= t1);

    return { pWeight, pReps, p1rm, achieved };
  }, [goal, bestWeight, bestReps, bestEst1RM]);

  async function save() {
    setLoading(true);
    try {
      const payload: Goal = {
        exerciseName,
        targetWeight: weight.trim() ? Number(weight) : undefined,
        targetReps: reps.trim() ? Number(reps) : undefined,
        targetEst1RM: est1rm.trim() ? Number(est1rm) : undefined,
      };
      const res = await fetch('/api/goals', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Failed to save goal');
      await refresh();
    } finally {
      setLoading(false);
    }
  }

  async function clearGoal() {
    setLoading(true);
    try {
      const res = await fetch('/api/goals', {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ exerciseName }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Failed to delete goal');
      await refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={status?.achieved ? 'goal-card achieved' : 'goal-card'}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ fontWeight: 800, fontSize: 16 }}>Goal</div>
        {status?.achieved ? <span className="badge badge-warning">Achieved</span> : goal ? <span className="badge badge-accent">In progress</span> : null}
        <div style={{ flex: 1 }} />
        {goal ? (
          <button className="btn btn-danger btn-sm" onClick={clearGoal} disabled={loading}>
            Delete goal
          </button>
        ) : null}
      </div>

      <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
        <div>
          <div className="stat-label">Target weight</div>
          <input className="input" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="e.g. 225" />
          {goal?.targetWeight ? (
            <div style={{ marginTop: 8 }}>
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${status?.pWeight || 0}%` }} />
              </div>
              <div style={{ marginTop: 6, color: 'var(--text-secondary)', fontSize: 12 }}>
                Best {bestWeight} / {goal.targetWeight} ({status?.pWeight || 0}%)
              </div>
            </div>
          ) : null}
        </div>

        <div>
          <div className="stat-label">Target reps</div>
          <input className="input" value={reps} onChange={(e) => setReps(e.target.value)} placeholder="e.g. 10" />
          {goal?.targetReps ? (
            <div style={{ marginTop: 8 }}>
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${status?.pReps || 0}%` }} />
              </div>
              <div style={{ marginTop: 6, color: 'var(--text-secondary)', fontSize: 12 }}>
                Best {bestReps} / {goal.targetReps} ({status?.pReps || 0}%)
              </div>
            </div>
          ) : null}
        </div>

        <div>
          <div className="stat-label">Target est. 1RM</div>
          <input className="input" value={est1rm} onChange={(e) => setEst1rm(e.target.value)} placeholder="e.g. 275" />
          {goal?.targetEst1RM ? (
            <div style={{ marginTop: 8 }}>
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${status?.p1rm || 0}%` }} />
              </div>
              <div style={{ marginTop: 6, color: 'var(--text-secondary)', fontSize: 12 }}>
                Best {Math.round(bestEst1RM)} / {goal.targetEst1RM} ({status?.p1rm || 0}%)
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div style={{ marginTop: 12, display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
        <button className="btn btn-secondary" onClick={refresh} disabled={loading}>
          Refresh
        </button>
        <button className="btn btn-primary" onClick={save} disabled={loading}>
          Save goal
        </button>
      </div>

      <div style={{ marginTop: 8, color: 'var(--text-muted)', fontSize: 12 }}>
        Tip: set just one target (weight OR reps OR 1RM) if you want it super simple.
      </div>
    </div>
  );
}
