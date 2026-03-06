'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';

// ============================================================
// MUSCLE RECOVERY HEATMAP — FULL SYSTEM (wired to Workout Tracker)
// ============================================================

// --- EXERCISE → MUSCLE GROUP MAPPING ---
// NOTE: we match by "includes" (substring) so it works with messy names.
const EXERCISE_MUSCLE_MAP: Record<string, string[]> = {
  // Chest
  'bench press': ['chest', 'front_delts', 'triceps'],
  'incline bench': ['upper_chest', 'front_delts', 'triceps'],
  'incline dumb': ['upper_chest', 'front_delts', 'triceps'],
  'flat bench': ['chest', 'front_delts', 'triceps'],
  'dumb bench': ['chest', 'front_delts', 'triceps'],
  'dumbbell fly': ['chest'],
  'cable fly': ['chest'],
  'push up': ['chest', 'front_delts', 'triceps'],
  'chest press': ['chest', 'front_delts', 'triceps'],
  'chest machien': ['chest', 'front_delts', 'triceps'],
  'decline bench': ['chest', 'triceps'],

  // Back
  'barbell row': ['upper_back', 'lats', 'biceps'],
  'row': ['upper_back', 'lats', 'biceps'],
  'lat pulldown': ['lats', 'biceps'],
  'lat pull down': ['lats', 'biceps'],
  'pull down': ['lats', 'biceps'],
  'pull up': ['lats', 'upper_back', 'biceps'],
  'cable row': ['upper_back', 'lats'],
  'deadlift': ['lower_back', 'glutes', 'hamstrings', 'upper_back'],
  't bar': ['upper_back', 'lats'],
  'face pull': ['rear_delts', 'upper_back'],
  'shrug': ['traps'],

  // Shoulders
  'ohp': ['front_delts', 'side_delts', 'triceps'],
  'overhead press': ['front_delts', 'side_delts', 'triceps'],
  'shoulder press': ['front_delts', 'side_delts', 'triceps'],
  'lateral raise': ['side_delts'],
  'lat raise': ['side_delts'],
  'front raise': ['front_delts'],
  'reverse fly': ['rear_delts'],
  'rear delt': ['rear_delts'],

  // Arms
  'hammer curl': ['biceps', 'forearms'],
  'bicep curl': ['biceps'],
  'barbell curl': ['biceps'],
  'preacher': ['biceps'],
  'reverse curl': ['biceps', 'forearms'],
  'tri': ['triceps'],
  'tricep': ['triceps'],
  'skull crusher': ['triceps'],
  'pushdown': ['triceps'],

  // Legs
  'back squat': ['quads', 'glutes', 'hamstrings', 'lower_back'],
  'back squar': ['quads', 'glutes', 'hamstrings', 'lower_back'],
  'front squat': ['quads', 'core'],
  'leg press': ['quads', 'glutes'],
  'leg extension': ['quads'],
  'leg exten': ['quads'],
  'leg curl': ['hamstrings'],
  'hamstring curl': ['hamstrings'],
  'romanian deadlift': ['hamstrings', 'glutes', 'lower_back'],
  'rdl': ['hamstrings', 'glutes', 'lower_back'],
  'lunge': ['quads', 'glutes'],
  'hip thrust': ['glutes', 'hamstrings'],
  'calf raise': ['calves'],
  'seated calf': ['calves'],

  // Core
  'plank': ['core'],
  'crunch': ['core'],
  'ab wheel': ['core'],
  'ab rollout': ['core'],
  'cable crunch': ['core'],
  'leg raise': ['core'],
};

function pickMusclesForExercise(exercise: string): string[] {
  // exact mapping file uses original exercise names; we pass that in too.
  // (we keep this fallback substring matcher for new/unknown exercises).
  const key = exercise.toLowerCase().trim().replace(/\s+/g, ' ');
  const keys = Object.keys(EXERCISE_MUSCLE_MAP).sort((a, b) => b.length - a.length);
  for (const k of keys) {
    if (key.includes(k)) return EXERCISE_MUSCLE_MAP[k];
  }
  return [];
}

// --- MUSCLE GROUP DEFINITIONS ---
const MUSCLE_GROUPS: Record<
  string,
  { label: string; region: 'front' | 'back'; recoveryHours: number }
> = {
  chest: { label: 'Chest', region: 'front', recoveryHours: 60 },
  upper_chest: { label: 'Upper Chest', region: 'front', recoveryHours: 60 },
  front_delts: { label: 'Front Delts', region: 'front', recoveryHours: 48 },
  side_delts: { label: 'Side Delts', region: 'front', recoveryHours: 48 },
  biceps: { label: 'Biceps', region: 'front', recoveryHours: 36 },
  forearms: { label: 'Forearms', region: 'front', recoveryHours: 24 },
  quads: { label: 'Quads', region: 'front', recoveryHours: 72 },
  core: { label: 'Core', region: 'front', recoveryHours: 24 },
  upper_back: { label: 'Upper Back', region: 'back', recoveryHours: 60 },
  lats: { label: 'Lats', region: 'back', recoveryHours: 60 },
  traps: { label: 'Traps', region: 'back', recoveryHours: 36 },
  rear_delts: { label: 'Rear Delts', region: 'back', recoveryHours: 48 },
  triceps: { label: 'Triceps', region: 'back', recoveryHours: 36 },
  lower_back: { label: 'Lower Back', region: 'back', recoveryHours: 66 },
  glutes: { label: 'Glutes', region: 'back', recoveryHours: 72 },
  hamstrings: { label: 'Hamstrings', region: 'back', recoveryHours: 72 },
  calves: { label: 'Calves', region: 'back', recoveryHours: 48 },
};

type SetRow = {
  date: string; // ISO
  exercise: string;
  weight: number;
  reps: number;
  volume: number;
};

// --- FATIGUE ENGINE ---
function computeMuscleState(rows: SetRow[], exerciseMap: Record<string, string[]>, now: number) {
  const DAY = 86400000;
  const WEEK = 7 * DAY;
  const BASELINE_WEEKS = 4;

  function classifyFatigue({
    fatigue,
    hoursSinceLast,
    recoveryPct,
    intensityRatio,
  }: {
    fatigue: number;
    hoursSinceLast: number;
    recoveryPct: number;
    intensityRatio: number;
  }) {
    let status: string;
    let color: string;
    let suggestion: string;

    if (hoursSinceLast > 240) {
      status = 'cold';
      color = '#2a2a32';
      suggestion = `Haven't trained in ${Math.floor(hoursSinceLast / 24)} days — consider adding this back`;
    } else if (fatigue >= 75) {
      status = 'cooked';
      const t = (fatigue - 75) / 25;
      color = lerpColor('#e84545', '#ff1a1a', t);
      suggestion = `Running hot at ${Math.round(intensityRatio * 100)}% of baseline — rest or go light`;
    } else if (fatigue >= 50) {
      status = 'recovering';
      const t = (fatigue - 50) / 25;
      color = lerpColor('#e8b545', '#e87545', t);
      suggestion = `Still recovering — ${Math.round(100 - recoveryPct)}% fatigued`;
    } else if (fatigue >= 25) {
      status = 'moderate';
      const t = (fatigue - 25) / 25;
      color = lerpColor('#45e86b', '#c8e845', t);
      suggestion = "Mostly recovered — good to train if it's on the schedule";
    } else {
      status = 'fresh';
      const t = fatigue / 25;
      color = lerpColor('#1a8a3e', '#45e86b', t);
      suggestion = recoveryPct >= 100 ? 'Fully recovered and ready to go' : 'Fresh — prime time to train this muscle';
    }

    return { status, color, suggestion };
  }

  const muscleWork: Record<string, any[]> = {};
  Object.keys(MUSCLE_GROUPS).forEach((m) => {
    muscleWork[m] = [];
  });

  rows.forEach((row) => {
    const exact = exerciseMap[row.exercise] || exerciseMap[row.exercise.trim()] || [];
    const muscles = exact.length ? exact : pickMusclesForExercise(row.exercise);
    if (!muscles.length) return;
    const ts = new Date(row.date).getTime();

    // Weighted muscle contribution: primary muscles get more credit than secondary.
    // This prevents biceps/triceps from looking "cooked" just because you did rows/pulldowns.
    const baseWeights = [1.0, 0.65, 0.45, 0.35, 0.3, 0.25];
    const weights = muscles.map((_, i) => baseWeights[i] ?? 0.2);
    const sumW = weights.reduce((a, b) => a + b, 0) || 1;

    muscles.forEach((m, i) => {
      if (!muscleWork[m]) return;
      const w = weights[i] / sumW;
      muscleWork[m].push({
        ts,
        sets: w, // weighted set credit
        volume: row.volume * w,
        weight: row.weight,
        reps: row.reps,
      });
    });
  });

  const states: Record<string, any> = {};

  Object.entries(muscleWork).forEach(([muscle, work]) => {
    const info = MUSCLE_GROUPS[muscle];

    if (!work.length) {
      states[muscle] = {
        fatigue: 0,
        status: 'untrained',
        color: '#2a2a32',
        label: info.label,
        region: info.region,
        sets7d: 0,
        volume7d: 0,
        baselineSets: 0,
        baselineVolume: 0,
        hoursSinceLast: Infinity,
        recoveryPct: 100,
        intensityRatio: 0,
        suggestion: 'No data — start training this muscle!',
      };
      return;
    }

    const fourWeeksAgo = now - BASELINE_WEEKS * WEEK;
    const eightWeeksAgo = now - 8 * WEEK;
    const baselineWork = work.filter((w) => w.ts >= eightWeeksAgo && w.ts < fourWeeksAgo);

    let baselineSetsPerWeek = 0;
    let baselineVolumePerWeek = 0;

    if (baselineWork.length > 0) {
      const baseWeeks = Math.max(1, (fourWeeksAgo - eightWeeksAgo) / WEEK);
      baselineSetsPerWeek = baselineWork.length / baseWeeks;
      baselineVolumePerWeek = baselineWork.reduce((s, w) => s + w.volume, 0) / baseWeeks;
    } else {
      const allWeeks = Math.max(1, (now - Math.min(...work.map((w) => w.ts))) / WEEK);
      baselineSetsPerWeek = work.length / allWeeks;
      baselineVolumePerWeek = work.reduce((s, w) => s + w.volume, 0) / allWeeks;
    }

    const recent = work.filter((w) => w.ts >= now - WEEK);
    const sets7dRaw = recent.reduce((s, w) => s + (w.sets || 0), 0);
    const sets7d = Math.round(sets7dRaw * 10) / 10; // avoid repeating decimals from weighted set credit
    const volume7d = recent.reduce((s, w) => s + w.volume, 0);

    const setsRatio = baselineSetsPerWeek > 0 ? sets7d / baselineSetsPerWeek : sets7d > 0 ? 2.0 : 0;
    const volumeRatio = baselineVolumePerWeek > 0 ? volume7d / baselineVolumePerWeek : volume7d > 0 ? 2.0 : 0;
    const intensityRatio = setsRatio * 0.35 + volumeRatio * 0.65;

    const lastTrainedTs = Math.max(...work.map((w) => w.ts));
    const hoursSinceLast = (now - lastTrainedTs) / 3600000;
    // Nonlinear recovery curve: early hours recover slower (keeps "trained yesterday" looking meaningfully fatigued).
    const ratio = Math.max(0, Math.min(1, hoursSinceLast / info.recoveryHours));
    const recoveryPct = Math.min(100, Math.pow(ratio, 1.7) * 100);

    // Base fatigue from time since last trained...
    const baseFatigue = Math.max(0, 100 - recoveryPct);

    // ...then scale by how hard you’ve been training that muscle lately (data-driven intensity).
    // intensityRatio ~= 1 means "normal" vs baseline; >1 means you’re pushing it more than usual.
    const intensityScale = Math.max(0.7, Math.min(1.6, 0.85 + 0.45 * intensityRatio));
    let fatigue = Math.round(Math.max(0, Math.min(100, baseFatigue * intensityScale)));

    // If you’ve ever trained it, never show as perfect 0% — it reads wrong.
    if (Number.isFinite(lastTrainedTs)) fatigue = Math.max(10, fatigue);

    // Muscle bias (temporary tuning): legs + a touch of chest/back.
    const bias: Record<string, number> = {
      quads: 8,
      glutes: 8,
      hamstrings: 8,
      chest: 4,
      upper_chest: 4,
      upper_back: 4,
      lats: 4,
      forearms: 8,
    };
    fatigue = Math.max(0, Math.min(100, fatigue + (bias[muscle] || 0)));

    const recencyScore = Math.round(baseFatigue);
    const intensityScore = Math.min(100, intensityRatio * 50);

    const { status, color, suggestion } = classifyFatigue({ fatigue, hoursSinceLast, recoveryPct, intensityRatio });

    states[muscle] = {
      fatigue,
      status,
      color,
      label: info.label,
      region: info.region,
      sets7d,
      volume7d: Math.round(volume7d),
      baselineSets: Math.round(baselineSetsPerWeek * 10) / 10,
      baselineVolume: Math.round(baselineVolumePerWeek),
      hoursSinceLast: Math.round(hoursSinceLast),
      recoveryPct: Math.round(recoveryPct),
      intensityRatio: Math.round(intensityRatio * 100),
      suggestion,
    };
  });

  // --- Coupling tweaks (subjective, but matches how fatigue carries across related regions)
  // Upper chest should generally track chest fatigue, just a touch lower.
  if (states.upper_chest && states.chest) {
    const chestF = Number(states.chest.fatigue || 0);
    const uc = states.upper_chest;

    // Keep upper chest at least 85% of chest fatigue.
    const minUc = Math.round(chestF * 0.85);
    const nextFatigue = Math.max(Number(uc.fatigue || 0), minUc);

    if (nextFatigue !== uc.fatigue) {
      uc.fatigue = Math.min(100, nextFatigue);
      const hoursSinceLast = Number(uc.hoursSinceLast ?? 0);
      const recoveryPct = Number(uc.recoveryPct ?? 100);
      const intensityRatio = Number(uc.intensityRatio ?? 0) / 100; // stored as %
      const cls = classifyFatigue({ fatigue: uc.fatigue, hoursSinceLast, recoveryPct, intensityRatio });
      uc.status = cls.status;
      uc.color = cls.color;
      uc.suggestion = cls.suggestion;
    }
  }

  return states;
}

function lerpColor(a: string, b: string, t: number) {
  t = Math.max(0, Math.min(1, t));
  const ah = parseInt(a.replace('#', ''), 16);
  const bh = parseInt(b.replace('#', ''), 16);
  const ar = (ah >> 16) & 0xff,
    ag = (ah >> 8) & 0xff,
    ab = ah & 0xff;
  const br = (bh >> 16) & 0xff,
    bg = (bh >> 8) & 0xff,
    bb = bh & 0xff;
  const rr = Math.round(ar + (br - ar) * t);
  const rg = Math.round(ag + (bg - ag) * t);
  const rb = Math.round(ab + (bb - ab) * t);
  return `rgb(${rr},${rg},${rb})`;
}

// --- BODY SVG PATHS ---
const BODY_PATHS: Record<string, Record<string, string>> = {
  chest: {
    front: 'M 118,105 C 118,100 125,92 140,90 L 140,115 C 135,118 125,118 118,115 Z',
    front2: 'M 162,105 C 162,100 155,92 140,90 L 140,115 C 145,118 155,118 162,115 Z',
  },
  upper_chest: {
    front:
      'M 120,90 C 122,85 130,82 140,82 C 150,82 158,85 160,90 L 155,95 C 150,90 145,88 140,88 C 135,88 130,90 125,95 Z',
  },
  front_delts: {
    front_l: 'M 112,88 C 108,90 105,96 105,104 L 112,108 L 118,98 C 116,94 114,90 112,88 Z',
    front_r: 'M 168,88 C 172,90 175,96 175,104 L 168,108 L 162,98 C 164,94 166,90 168,88 Z',
  },
  side_delts: {
    front_l: 'M 108,86 C 104,88 100,94 100,100 L 105,104 C 105,96 108,90 112,88 Z',
    front_r: 'M 172,86 C 176,88 180,94 180,100 L 175,104 C 175,96 172,90 168,88 Z',
  },
  biceps: {
    front_l: 'M 100,105 C 98,112 97,120 98,130 L 105,132 L 110,118 L 108,108 Z',
    front_r: 'M 180,105 C 182,112 183,120 182,130 L 175,132 L 170,118 L 172,108 Z',
  },
  forearms: {
    front_l: 'M 98,132 C 96,142 94,152 93,160 L 100,162 L 105,145 L 105,132 Z',
    front_r: 'M 182,132 C 184,142 186,152 187,160 L 180,162 L 175,145 L 175,132 Z',
    back_l: 'M 99,132 C 97,142 95,152 94,160 L 101,162 L 106,145 L 106,132 Z',
    back_r: 'M 181,132 C 183,142 185,152 186,160 L 179,162 L 174,145 L 174,132 Z',
  },
  core: {
    front: 'M 128,118 L 152,118 L 152,155 C 148,160 132,160 128,155 Z',
  },
  quads: {
    front_l: 'M 122,162 C 120,175 118,190 118,205 L 128,208 L 135,185 L 135,162 Z',
    front_r: 'M 158,162 C 160,175 162,190 162,205 L 152,208 L 145,185 L 145,162 Z',
  },
  calves: {
    front_l: 'M 119,215 C 118,228 118,240 120,252 L 128,252 L 130,235 L 128,215 Z',
    front_r: 'M 161,215 C 162,228 162,240 160,252 L 152,252 L 150,235 L 152,215 Z',
  },
  upper_back: {
    back:
      'M 120,88 C 125,85 133,83 140,83 C 147,83 155,85 160,88 L 158,105 C 152,100 146,98 140,98 C 134,98 128,100 122,105 Z',
  },
  lats: {
    back_l: 'M 118,108 C 116,115 115,125 118,138 L 130,140 L 132,118 L 122,108 Z',
    back_r: 'M 162,108 C 164,115 165,125 162,138 L 150,140 L 148,118 L 158,108 Z',
  },
  traps: {
    back: 'M 125,75 L 140,72 L 155,75 L 158,85 L 140,82 L 122,85 Z',
  },
  rear_delts: {
    back_l: 'M 108,86 C 104,90 102,96 102,102 L 110,105 L 115,95 L 112,88 Z',
    back_r: 'M 172,86 C 176,90 178,96 178,102 L 170,105 L 165,95 L 168,88 Z',
  },
  triceps: {
    back_l: 'M 100,106 C 98,115 97,125 98,132 L 108,130 L 110,115 L 106,106 Z',
    back_r: 'M 180,106 C 182,115 183,125 182,132 L 172,130 L 170,115 L 174,106 Z',
  },
  lower_back: {
    back: 'M 126,138 L 154,138 L 154,158 C 150,162 130,162 126,158 Z',
  },
  glutes: {
    back_l: 'M 124,160 C 122,168 122,175 125,180 L 138,178 L 138,160 Z',
    back_r: 'M 156,160 C 158,168 158,175 155,180 L 142,178 L 142,160 Z',
  },
  hamstrings: {
    back_l: 'M 122,182 C 120,195 119,208 120,215 L 130,215 L 135,195 L 135,182 Z',
    back_r: 'M 158,182 C 160,195 161,208 160,215 L 150,215 L 145,195 L 145,182 Z',
  },
};

function MuscleTooltip({ muscle, state, x, y }: { muscle: string; state: any; x: number; y: number }) {
  if (!state) return null;
  const statusEmoji: Record<string, string> = {
    cooked: '🔥',
    recovering: '⏳',
    moderate: '✅',
    fresh: '💪',
    cold: '🧊',
    untrained: '❓',
  };

  return (
    <div
      style={{
        position: 'fixed',
        left: x + 16,
        top: y - 8,
        background: 'rgba(10,10,14,0.95)',
        backdropFilter: 'blur(20px)',
        border: `1px solid ${state.color}40`,
        borderRadius: 14,
        padding: '16px 20px',
        minWidth: 260,
        zIndex: 1000,
        fontFamily: 'DM Sans, system-ui, sans-serif',
        boxShadow: `0 8px 32px rgba(0,0,0,0.5), 0 0 20px ${state.color}15`,
        animation: 'tooltipIn 0.15s ease-out',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <div
          style={{
            width: 10,
            height: 10,
            borderRadius: '50%',
            background: state.color,
            boxShadow: `0 0 8px ${state.color}80`,
          }}
        />
        <span style={{ color: '#f5f5f7', fontWeight: 700, fontSize: 15 }}>{state.label}</span>
        <span style={{ marginLeft: 'auto', fontSize: 13 }}>
          {statusEmoji[state.status] || ''} {state.status}
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '8px 16px',
          fontSize: 12,
          color: '#8e8e93',
        }}
      >
        <div>
          <div style={{ color: '#636366', fontSize: 10, textTransform: 'uppercase', letterSpacing: 1 }}>Fatigue</div>
          <div style={{ color: state.color, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontWeight: 600, fontSize: 20 }}>
            {state.fatigue}%
          </div>
        </div>
        <div>
          <div style={{ color: '#636366', fontSize: 10, textTransform: 'uppercase', letterSpacing: 1 }}>vs Baseline</div>
          <div
            style={{
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontWeight: 600,
              fontSize: 20,
              color: state.intensityRatio > 120 ? '#e84545' : state.intensityRatio > 80 ? '#e8b545' : '#45e86b',
            }}
          >
            {state.intensityRatio}%
          </div>
        </div>
        <div>
          <div style={{ color: '#636366', fontSize: 10, textTransform: 'uppercase', letterSpacing: 1 }}>7d Sets</div>
          <div style={{ color: '#f5f5f7', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 14 }}>
            {state.sets7d}{' '}
            <span style={{ color: '#636366', fontSize: 10 }}>/ {state.baselineSets}/wk avg</span>
          </div>
        </div>
        <div>
          <div style={{ color: '#636366', fontSize: 10, textTransform: 'uppercase', letterSpacing: 1 }}>7d Volume</div>
          <div style={{ color: '#f5f5f7', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 14 }}>
            {Number(state.volume7d || 0).toLocaleString()} <span style={{ color: '#636366', fontSize: 10 }}>lbs</span>
          </div>
        </div>
        <div>
          <div style={{ color: '#636366', fontSize: 10, textTransform: 'uppercase', letterSpacing: 1 }}>Recovery</div>
          <div style={{ color: '#f5f5f7', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 14 }}>{state.recoveryPct}%</div>
        </div>
        <div>
          <div style={{ color: '#636366', fontSize: 10, textTransform: 'uppercase', letterSpacing: 1 }}>Last Hit</div>
          <div style={{ color: '#f5f5f7', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 14 }}>
            {Number.isFinite(state.hoursSinceLast) ? (state.hoursSinceLast < 24 ? `${Math.round(state.hoursSinceLast)}h ago` : `${Math.floor(state.hoursSinceLast / 24)}d ago`) : '—'}
          </div>
        </div>
      </div>

      <div style={{ marginTop: 12, background: '#1c1c22', borderRadius: 4, height: 6, overflow: 'hidden' }}>
        <div
          style={{
            width: `${state.fatigue}%`,
            height: '100%',
            background: `linear-gradient(90deg, #45e86b, ${state.color})`,
            borderRadius: 4,
            transition: 'width 0.5s ease',
          }}
        />
      </div>

      <div style={{ marginTop: 10, fontSize: 11, color: '#8e8e93', lineHeight: 1.4, fontStyle: 'italic' }}>{state.suggestion}</div>
    </div>
  );
}

function BodySilhouette({
  view,
  muscleStates,
  onHover,
  onLeave,
  selectedMuscle,
}: {
  view: 'front' | 'back';
  muscleStates: Record<string, any>;
  onHover: (muscle: string, x: number, y: number) => void;
  onLeave: () => void;
  selectedMuscle: string | null;
}) {
  const paths: any[] = [];

  Object.entries(BODY_PATHS).forEach(([muscle, regions]) => {
    Object.entries(regions).forEach(([regionKey, d]) => {
      const isThisView = view === 'front' ? regionKey.startsWith('front') : regionKey.startsWith('back');
      if (!isThisView) return;

      const state = muscleStates[muscle];
      const color = state ? state.color : '#2a2a32';
      const isSelected = selectedMuscle === muscle;
      const glow = state && state.fatigue > 60;

      paths.push(
        <g key={`${muscle}-${regionKey}`}>
          {glow ? <path d={d} fill={color} opacity={0.3} filter="url(#muscleGlow)" style={{ animation: 'pulse 2s ease-in-out infinite' }} /> : null}
          <path
            d={d}
            fill={color}
            stroke={isSelected ? '#f5f5f7' : `${color}60`}
            strokeWidth={isSelected ? 1.5 : 0.5}
            opacity={isSelected ? 1 : 0.85}
            style={{
              cursor: 'pointer',
              transition: 'all 0.25s ease',
              filter: isSelected ? `drop-shadow(0 0 8px ${color}80)` : 'none',
            }}
            onMouseEnter={(e) => onHover(muscle, (e as any).clientX, (e as any).clientY)}
            onMouseLeave={onLeave}
          />
        </g>
      );
    });
  });

  const outlinePath =
    'M 140,30 C 130,30 125,35 124,42 C 123,48 125,52 128,55 C 122,58 118,65 115,72 C 112,76 110,82 108,86 C 104,88 100,94 100,100 C 98,108 97,118 97,128 C 96,138 94,150 93,160 C 92,165 91,170 92,172 L 98,174 C 100,170 102,165 105,160 C 108,152 110,140 112,130 L 112,135 C 112,142 115,150 118,158 C 120,162 120,168 120,175 C 118,188 118,200 118,210 C 118,220 118,235 120,252 C 120,258 122,262 126,264 L 134,264 C 136,260 136,256 135,250 C 133,238 130,225 130,215 C 130,208 132,198 135,188 C 137,182 138,175 138,168 L 140,168 L 142,168 C 142,175 143,182 145,188 C 148,198 150,208 150,215 C 150,225 147,238 145,250 C 144,256 144,260 146,264 L 154,264 C 158,262 160,258 160,252 C 162,235 162,220 162,210 C 162,200 162,188 160,175 C 160,168 160,162 162,158 C 165,150 168,142 168,135 L 168,130 C 170,140 172,152 175,160 C 178,165 180,170 182,174 L 188,172 C 189,170 188,165 187,160 C 186,150 184,138 183,128 C 183,118 182,108 180,100 C 180,94 176,88 172,86 C 170,82 168,76 165,72 C 162,65 158,58 152,55 C 155,52 157,48 156,42 C 155,35 150,30 140,30 Z';

  return (
    <svg viewBox="85 25 110 250" style={{ width: '100%', maxWidth: 380, height: 'auto', display: 'block', margin: '0 auto' }}>
      <defs>
        <filter id="muscleGlow">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <path d={outlinePath} fill="none" stroke="#2a2a3280" strokeWidth="0.8" />
      <circle cx="140" cy="38" r="12" fill="none" stroke="#2a2a3280" strokeWidth="0.8" />
      {paths}
      <text x="140" y="278" textAnchor="middle" fill="#636366" fontSize="9" fontFamily="DM Sans, system-ui, sans-serif" fontWeight="500" letterSpacing="2">
        {view.toUpperCase()}
      </text>
    </svg>
  );
}

function MuscleList({
  muscleStates,
  view,
  onSelect,
  selectedMuscle,
}: {
  muscleStates: Record<string, any>;
  view: 'front' | 'back';
  onSelect: (muscle: string) => void;
  selectedMuscle: string | null;
}) {
  const muscles = Object.entries(muscleStates)
    .filter(([_, s]) => (s as any).region === view)
    .sort((a, b) => (b[1] as any).fatigue - (a[1] as any).fatigue);

  const statusEmoji: Record<string, string> = {
    cooked: '🔥',
    recovering: '⏳',
    moderate: '✅',
    fresh: '💪',
    cold: '🧊',
    untrained: '❓',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {muscles.map(([key, state]) => (
        <div
          key={key}
          onClick={() => onSelect(key)}
          style={{
            display: 'grid',
            gridTemplateColumns: '10px 1fr 52px 36px',
            alignItems: 'center',
            gap: 10,
            padding: '8px 12px',
            borderRadius: 10,
            cursor: 'pointer',
            background: selectedMuscle === key ? '#1c1c22' : 'transparent',
            border: selectedMuscle === key ? `1px solid ${(state as any).color}30` : '1px solid transparent',
            transition: 'all 0.2s ease',
          }}
        >
          <div
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: (state as any).color,
              boxShadow: (state as any).fatigue > 60 ? `0 0 6px ${(state as any).color}80` : 'none',
            }}
          />
          <span style={{ color: '#f5f5f7', fontSize: 13, fontWeight: 500 }}>{(state as any).label}</span>
          <span
            style={{
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: 12,
              fontWeight: 600,
              color: (state as any).color,
              textAlign: 'right',
            }}
          >
            {(state as any).fatigue}%
          </span>
          <span style={{ fontSize: 12, textAlign: 'center' }}>{statusEmoji[(state as any).status] || ''}</span>
        </div>
      ))}
    </div>
  );
}

function Legend() {
  const items = [
    { color: '#ff1a1a', label: 'Cooked (75–100%)' },
    { color: '#e87545', label: 'Recovering (50–75%)' },
    { color: '#c8e845', label: 'Moderate (25–50%)' },
    { color: '#45e86b', label: 'Fresh (0–25%)' },
    { color: '#2a2a32', label: 'Cold (10+ days)' },
  ];

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px', padding: '12px 16px', background: '#0f0f13', borderRadius: 12, border: '1px solid #1c1c22' }}>
      {items.map((item) => (
        <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{ width: 10, height: 10, borderRadius: 3, background: item.color }} />
          <span style={{ fontSize: 11, color: '#8e8e93' }}>{item.label}</span>
        </div>
      ))}
    </div>
  );
}

export default function MuscleRecoveryHeatmap({
  workoutRows,
  exerciseMuscleMap,
}: {
  workoutRows: Array<{ exerciseName: string; weight: number; rep: number; date: string }>;
  exerciseMuscleMap: Record<string, string[]>;
}) {
  const [view, setView] = useState<'front' | 'back'>('front');
  const [tooltip, setTooltip] = useState<{ muscle: string; x: number; y: number } | null>(null);
  const [selectedMuscle, setSelectedMuscle] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 100);
    return () => clearTimeout(t);
  }, []);

  const workoutData: SetRow[] = useMemo(() => {
    return (workoutRows || []).map((r) => ({
      date: r.date,
      exercise: r.exerciseName,
      weight: r.weight || 0,
      reps: r.rep || 0,
      volume: (r.weight || 0) * (r.rep || 0),
    }));
  }, [workoutRows]);

  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const muscleStates = useMemo(() => computeMuscleState(workoutData, exerciseMuscleMap || {}, now), [workoutData, exerciseMuscleMap, now]);

  const fmtLastTrained = (hoursSinceLast: any) => {
    const h = Number(hoursSinceLast);
    if (!Number.isFinite(h) || h < 0) return '—';
    if (h < 24) return `${Math.round(h)}h`;
    return `${Math.floor(h / 24)}d`;
  };

  const handleHover = useCallback((muscle: string, x: number, y: number) => {
    setTooltip({ muscle, x, y });
    setSelectedMuscle(muscle);
  }, []);

  const handleLeave = useCallback(() => {
    setTooltip(null);
  }, []);

  const totalFatigue = Object.values(muscleStates) as any[];
  const avgFatigue = totalFatigue.length ? Math.round(totalFatigue.reduce((s, m) => s + (m.fatigue || 0), 0) / totalFatigue.length) : 0;
  const cookedCount = totalFatigue.filter((m) => m.status === 'cooked').length;
  const freshCount = totalFatigue.filter((m) => m.status === 'fresh').length;
  const coldCount = totalFatigue.filter((m) => m.status === 'cold').length;

  const selectedState = selectedMuscle ? (muscleStates as any)[selectedMuscle] : null;

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#0a0a0c',
        color: '#f5f5f7',
        fontFamily: 'DM Sans, system-ui, sans-serif',
        padding: '32px 24px',
        opacity: mounted ? 1 : 0,
        transition: 'opacity 0.6s ease',
      }}
    >
      <style>{`
        @keyframes pulse { 0%, 100% { opacity: 0.3; } 50% { opacity: 0.5; } }
        @keyframes tooltipIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>

      <div style={{ maxWidth: 1100, margin: '0 auto', animation: 'slideUp 0.5s ease-out' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 4 }}>
          <h1 style={{ fontSize: 28, fontWeight: 700, margin: 0, letterSpacing: -0.5 }}>Muscle Recovery</h1>
          <span style={{ fontSize: 13, color: '#636366', fontWeight: 500 }}>HEATMAP</span>
        </div>
        <p style={{ color: '#636366', fontSize: 13, margin: '4px 0 24px', lineHeight: 1.5 }}>
          Colors show fatigue relative to <em>your</em> baseline. Red means you went harder than usual <em>and</em> haven’t recovered yet.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 28, animation: 'slideUp 0.6s ease-out' }}>
          {[
            { label: 'AVG FATIGUE', value: `${avgFatigue}%`, color: avgFatigue > 50 ? '#e87545' : '#45e86b' },
            { label: 'COOKED', value: cookedCount, color: '#e84545', sub: 'muscle groups' },
            { label: 'FRESH', value: freshCount, color: '#45e86b', sub: 'ready to train' },
            { label: 'COLD', value: coldCount, color: '#636366', sub: 'need attention' },
          ].map((stat) => (
            <div key={stat.label} style={{ background: '#141418', border: '1px solid #1c1c22', borderRadius: 14, padding: '14px 16px' }}>
              <div style={{ fontSize: 10, color: '#636366', textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: 6 }}>{stat.label}</div>
              <div style={{ fontSize: 26, fontWeight: 700, color: stat.color, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>{stat.value}</div>
              {(stat as any).sub ? <div style={{ fontSize: 10, color: '#4a4a52', marginTop: 2 }}>{(stat as any).sub}</div> : null}
            </div>
          ))}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '340px 1fr 340px',
            gap: 24,
            alignItems: 'start',
            animation: 'slideUp 0.7s ease-out',
          }}
        >
          <div>
            <div style={{ fontSize: 11, color: '#636366', textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 10, fontWeight: 600 }}>
              {view === 'front' ? 'Front Muscles' : 'Back Muscles'}
            </div>
            <MuscleList muscleStates={muscleStates} view={view} onSelect={setSelectedMuscle} selectedMuscle={selectedMuscle} />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ display: 'flex', gap: 4, marginBottom: 16, background: '#141418', borderRadius: 10, padding: 3 }}>
              {(['front', 'back'] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  style={{
                    padding: '6px 20px',
                    borderRadius: 8,
                    border: 'none',
                    background: view === v ? '#2a2a32' : 'transparent',
                    color: view === v ? '#f5f5f7' : '#636366',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                    fontFamily: 'DM Sans, system-ui, sans-serif',
                    transition: 'all 0.2s ease',
                    textTransform: 'uppercase',
                    letterSpacing: 1,
                  }}
                >
                  {v}
                </button>
              ))}
            </div>
            <BodySilhouette view={view} muscleStates={muscleStates} onHover={handleHover} onLeave={handleLeave} selectedMuscle={selectedMuscle} />
          </div>

          <div style={{ background: '#141418', border: '1px solid #1c1c22', borderRadius: 16, padding: 20, minHeight: 300 }}>
            {selectedState ? (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                  <div style={{ width: 12, height: 12, borderRadius: '50%', background: selectedState.color, boxShadow: `0 0 10px ${selectedState.color}60` }} />
                  <span style={{ fontWeight: 700, fontSize: 16 }}>{selectedState.label}</span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
                  <svg width="120" height="120" viewBox="0 0 120 120">
                    <circle cx="60" cy="60" r="50" fill="none" stroke="#1c1c22" strokeWidth="8" />
                    <circle
                      cx="60"
                      cy="60"
                      r="50"
                      fill="none"
                      stroke={selectedState.color}
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray={`${selectedState.fatigue * 3.14} 314`}
                      transform="rotate(-90 60 60)"
                      style={{ transition: 'stroke-dasharray 0.6s ease' }}
                    />
                    <text x="60" y="55" textAnchor="middle" fill={selectedState.color} fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="22" fontWeight="700">
                      {selectedState.fatigue}
                    </text>
                    <text x="60" y="72" textAnchor="middle" fill="#636366" fontFamily="DM Sans, system-ui, sans-serif" fontSize="9" style={{ letterSpacing: 1 }}>
                      FATIGUE
                    </text>
                  </svg>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  {[
                    { label: 'vs Baseline', value: `${selectedState.intensityRatio}%`, hot: selectedState.intensityRatio > 120 },
                    { label: 'Recovery', value: `${selectedState.recoveryPct}%`, hot: selectedState.recoveryPct < 50 },
                    { label: '7d Sets', value: selectedState.sets7d },
                    { label: '7d Volume', value: Number(selectedState.volume7d || 0).toLocaleString() },
                    { label: 'Baseline/wk', value: `${selectedState.baselineSets} sets` },
                    { label: 'Last Trained', value: fmtLastTrained(selectedState.hoursSinceLast) },
                  ].map((stat) => (
                    <div key={stat.label} style={{ background: '#0f0f13', borderRadius: 10, padding: '10px 12px' }}>
                      <div style={{ fontSize: 9, color: '#4a4a52', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>{stat.label}</div>
                      <div style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 14, fontWeight: 600, color: (stat as any).hot ? '#e84545' : '#f5f5f7' }}>
                        {(stat as any).value}
                      </div>
                    </div>
                  ))}
                </div>

                <div style={{ marginTop: 14, padding: '10px 12px', background: `${selectedState.color}08`, border: `1px solid ${selectedState.color}20`, borderRadius: 10, fontSize: 12, color: '#8e8e93', lineHeight: 1.5 }}>
                  💡 {selectedState.suggestion}
                </div>
              </>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#4a4a52', fontSize: 13, textAlign: 'center', padding: '40px 0' }}>
                Hover or tap a muscle group<br />to see fatigue details
              </div>
            )}
          </div>

        </div>

        <div style={{ marginTop: 28, animation: 'slideUp 0.8s ease-out' }}>
          <Legend />
        </div>
      </div>

      {tooltip && (muscleStates as any)[tooltip.muscle] ? <MuscleTooltip muscle={tooltip.muscle} state={(muscleStates as any)[tooltip.muscle]} x={tooltip.x} y={tooltip.y} /> : null}
    </div>
  );
}
