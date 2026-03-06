import Link from 'next/link';

import { listExercises, loadWorkouts } from '../lib/workouts';
import { computePRs } from '../lib/prs';
import { loadHabits, dailyHabitCompletion, listHabits } from '../lib/habits';
import { loadBodySeries } from '../lib/bodyMetrics';
import { computeMiniRecovery, loadExerciseMuscleMap } from '../lib/recoveryMini';
import { loadJournal } from '../lib/journal';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function fmtPct01(x: number) {
  const n = Number.isFinite(x) ? x : 0;
  return `${Math.round(Math.max(0, Math.min(1, n)) * 100)}%`;
}

const MINI_COLORS = ['#111114', '#0f2f22', '#166c47', '#22c55e', '#86efac'];

function level01(v: number) {
  const r = Math.max(0, Math.min(1, v || 0));
  if (r <= 0) return 0;
  if (r <= 0.25) return 1;
  if (r <= 0.5) return 2;
  if (r <= 0.75) return 3;
  return 4;
}

function MiniGrid({
  values,
  cols = 14,
  highlightIndex,
}: {
  values: number[];
  cols?: number;
  highlightIndex?: number;
}) {
  const cell = 10;
  const gap = 3;
  return (
    <div
      style={{
        marginTop: 10,
        display: 'grid',
        gridTemplateColumns: `repeat(${cols}, ${cell}px)`,
        gap,
        alignItems: 'center',
        justifyContent: 'start',
      }}
    >
      <style>{`
        @keyframes todayPulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(52,211,153,0.0); border-color: rgba(52,211,153,0.35); }
          50% { box-shadow: 0 0 0 6px rgba(52,211,153,0.12); border-color: rgba(52,211,153,0.95); }
        }
      `}</style>

      {values.map((v, i) => {
        const isToday = typeof highlightIndex === 'number' && i === highlightIndex;
        return (
          <div
            key={i}
            style={{
              width: cell,
              height: cell,
              borderRadius: 3,
              background: isToday ? 'transparent' : MINI_COLORS[level01(v)],
              border: isToday ? '2px solid rgba(52,211,153,0.9)' : '1px solid #1c1c22',
              animation: isToday ? 'todayPulse 1.1s ease-in-out infinite' : undefined,
            }}
          />
        );
      })}
    </div>
  );
}

function MiniWeek7({ values, highlightIndex }: { values: number[]; highlightIndex: number }) {
  // values: 7 items, 0..1. Render as solid blue blocks.
  const cell = 14;
  const gap = 6;
  return (
    <div style={{ marginTop: 10, display: 'grid', gridTemplateColumns: `repeat(7, ${cell}px)`, gap }}>
      <style>{`
        @keyframes weekPulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(96,165,250,0.0); border-color: rgba(96,165,250,0.35); }
          50% { box-shadow: 0 0 0 7px rgba(96,165,250,0.14); border-color: rgba(96,165,250,0.95); }
        }
      `}</style>
      {values.slice(0, 7).map((v, i) => {
        const isToday = i === highlightIndex;
        const filled = v > 0;
        return (
          <div
            key={i}
            style={{
              width: cell,
              height: cell,
              borderRadius: 5,
              background: isToday ? 'transparent' : filled ? 'rgba(96,165,250,0.85)' : 'rgba(255,255,255,0.06)',
              border: isToday ? '2px solid rgba(96,165,250,0.95)' : '1px solid rgba(255,255,255,0.08)',
              animation: isToday ? 'weekPulse 1.1s ease-in-out infinite' : undefined,
            }}
          />
        );
      })}
    </div>
  );
}

function Sparkline({ values, stroke = '#60a5fa' }: { values: number[]; stroke?: string }) {
  const w = 160;
  const h = 36;
  const pad = 3;

  if (!values.length) return null;

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  const pts = values.map((v, i) => {
    const x = pad + (i * (w - pad * 2)) / Math.max(1, values.length - 1);
    const y = pad + (1 - (v - min) / range) * (h - pad * 2);
    return [x, y] as const;
  });

  const d = pts
    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`)
    .join(' ');

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ marginTop: 10, display: 'block' }}>
      <path d={d} fill="none" stroke={stroke} strokeWidth={2.2} strokeLinecap="round" />
    </svg>
  );
}

function HubCard({
  title,
  href,
  badge,
  gridValues,
  gridHighlightIndex,
  sparkValues,
  sparkColor,
  bottom,
}: {
  title: string;
  href: string;
  badge?: string;
  gridValues?: number[];
  gridHighlightIndex?: number;
  sparkValues?: number[];
  sparkColor?: string;
  bottom?: any;
}) {
  return (
    <Link href={href} className="card card-hover" style={{ display: 'block', padding: 16, textDecoration: 'none' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
        <div
          style={{
            fontWeight: 850,
            fontSize: 18,
            color: 'var(--text)',
            letterSpacing: 1.6,
            textTransform: 'uppercase',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
          }}
        >
          {title}
        </div>
        {badge ? <span className="badge badge-accent">{badge}</span> : null}
      </div>

      {gridValues?.length ? <MiniGrid values={gridValues} highlightIndex={gridHighlightIndex} /> : null}
      {sparkValues?.length ? <Sparkline values={sparkValues} stroke={sparkColor} /> : null}
      {bottom ? <div style={{ marginTop: 10 }}>{bottom}</div> : null}
    </Link>
  );
}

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

function dayKey(d: Date) {
  // Force LA time so day buckets + "today" box match reality (not server UTC quirks).
  const { y, m, d: dd } = laYmd(d);
  return `${y}-${m}-${dd}`;
}

function laNoonDate(d: Date) {
  // Anchor day math at noon LA to avoid timezone/DST edge cases.
  const { y, m, d: dd } = laYmd(d);
  return new Date(`${y}-${m}-${dd}T12:00:00-08:00`);
}

function lastNDaysKeys(n: number) {
  const out: string[] = [];
  const today = laNoonDate(new Date());
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    out.push(dayKey(d));
  }
  return out;
}

function weekKeysMonSun(base?: Date) {
  // Returns 7 day keys for the current week (Mon..Sun) in LA.
  const b = laNoonDate(base || new Date());
  const dow = b.getDay(); // 0 Sun..6 Sat
  const offsetToMon = (dow + 6) % 7; // Mon=0
  const mon = new Date(b);
  mon.setDate(b.getDate() - offsetToMon);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(mon);
    d.setDate(mon.getDate() + i);
    return dayKey(d);
  });
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function rgb(r: number, g: number, b: number) {
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
}

function recoveryColor01(x: number) {
  // x: 0 (fresh) -> green, 1 (cooked) -> red
  // Boost contrast so 15–35% fatigue doesn’t look basically identical.
  const t0 = Math.max(0, Math.min(1, x || 0));
  const t = Math.pow(t0, 0.65);
  // green -> amber -> red
  if (t < 0.5) {
    const u = t / 0.5;
    return rgb(lerp(34, 245, u), lerp(197, 158, u), lerp(94, 11, u)); // #22c55e -> #f59e0b
  }
  const u = (t - 0.5) / 0.5;
  return rgb(lerp(245, 239, u), lerp(158, 68, u), lerp(11, 68, u)); // #f59e0b -> #ef4444-ish
}

function MiniRecoveryBody({ fatigueByMuscle }: { fatigueByMuscle: Record<string, number> }) {
  // Two-up mini: front + back, so the preview actually reflects all recovery muscles.
  const w = 220;
  const h = 108;
  const f = (m: string) => Math.max(0, Math.min(100, Number(fatigueByMuscle?.[m] ?? 0))) / 100;
  const dot = (cx: number, cy: number, r: number, m: string) => (
    <circle key={m + cx + cy} cx={cx} cy={cy} r={r} fill={recoveryColor01(f(m))} opacity={0.95} />
  );

  const body = (ox: number, variant: 'front' | 'back') => (
    <g transform={`translate(${ox} 0)`}>
      <rect x="0" y="0" width="104" height={h} rx="14" fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.05)" />

      {/* head */}
      <circle cx="52" cy="17" r="8" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.08)" />

      {/* torso */}
      <path
        d="M24 30 C30 22 42 22 52 22 C62 22 74 22 80 30 C84 36 84 44 82 52 C78 66 68 70 52 70 C36 70 26 66 22 52 C20 44 20 36 24 30 Z"
        fill="rgba(255,255,255,0.035)"
        stroke="rgba(255,255,255,0.06)"
      />

      {/* legs */}
      <path d="M38 70 C36 78 36 90 38 100 M66 70 C68 78 68 90 66 100" fill="none" stroke="rgba(255,255,255,0.06)" strokeLinecap="round" />

      {/* dots */}
      {variant === 'front' ? (
        <>
          {dot(34, 36, 7, 'front_delts')}
          {dot(70, 36, 7, 'front_delts')}
          {dot(52, 45, 10, 'chest')}
          {dot(40, 54, 6, 'biceps')}
          {dot(64, 54, 6, 'biceps')}
          {dot(36, 62, 7, 'forearms')}
          {dot(68, 62, 7, 'forearms')}
          {dot(52, 59, 7, 'core')}
          {dot(44, 78, 8, 'quads')}
          {dot(60, 78, 8, 'quads')}
          {dot(44, 96, 6, 'calves')}
          {dot(60, 96, 6, 'calves')}
        </>
      ) : (
        <>
          {dot(36, 40, 7, 'upper_back')}
          {dot(68, 40, 7, 'upper_back')}
          {dot(32, 50, 7, 'lats')}
          {dot(72, 50, 7, 'lats')}
          {dot(52, 34, 6, 'traps')}
          {dot(36, 34, 6, 'rear_delts')}
          {dot(68, 34, 6, 'rear_delts')}
          {dot(40, 58, 6, 'triceps')}
          {dot(64, 58, 6, 'triceps')}
          {dot(36, 66, 7, 'forearms')}
          {dot(68, 66, 7, 'forearms')}
          {dot(52, 60, 7, 'lower_back')}
          {dot(44, 74, 8, 'glutes')}
          {dot(60, 74, 8, 'glutes')}
          {dot(44, 84, 7, 'hamstrings')}
          {dot(60, 84, 7, 'hamstrings')}
          {dot(52, 100, 6, 'calves')}
        </>
      )}

      <text x="52" y="18" textAnchor="middle" fontSize="9" fill="rgba(255,255,255,0.40)" style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
        {variant.toUpperCase()}
      </text>
    </g>
  );

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display: 'block' }}>
      {/* container */}
      <rect x="0" y="0" width={w} height={h} rx="14" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.06)" />

      {/* front + back */}
      {body(8, 'front')}
      {body(108, 'back')}
    </svg>
  );
}

export default function HomePage() {
  const workoutRows = loadWorkouts();
  const prs = computePRs(workoutRows);

  // --- Consistency mini-grid (last 28 days sets/day, normalized)
  const days28 = lastNDaysKeys(28);
  const setsByDay = new Map<string, number>();
  for (const r of workoutRows) {
    const t = new Date(r.date);
    if (Number.isNaN(t.getTime())) continue;
    const k = dayKey(t);
    setsByDay.set(k, (setsByDay.get(k) || 0) + 1);
  }
  const sets28 = days28.map((k) => setsByDay.get(k) || 0);
  const maxSets = Math.max(0, ...sets28);
  const setsGrid = sets28.map((c) => (maxSets ? c / maxSets : 0));

  const now = Date.now();
  const weekAgo = now - 7 * 24 * 3600 * 1000;
  const sets7d = workoutRows.filter((r) => {
    const t = new Date(r.date).getTime();
    return Number.isFinite(t) && t >= weekAgo;
  }).length;

  // --- Habits mini-grid (last 28 days completion %)
  const habitRows = loadHabits();
  const habits = listHabits(habitRows);
  const habitTotal = habits.length;
  const habitDaily = dailyHabitCompletion(habitRows);
  const pctByDay = new Map(habitDaily.map((d) => [d.day, d.pct] as const));
  const habitGrid = days28.map((k) => pctByDay.get(k) || 0);

  const todayKey = dayKey(new Date());
  // If we somehow can’t find it, fall back to last cell (today).
  const todayIdx28 = (() => {
    const idx = days28.indexOf(todayKey);
    return idx >= 0 ? idx : days28.length - 1;
  })();
  const todayHabitPct = pctByDay.get(todayKey) ?? 0;

  // --- Body preview
  const body = loadBodySeries();
  const lastWeight = body.weight[body.weight.length - 1]?.y;
  const lastCals = body.calories[body.calories.length - 1]?.y;
  const lastProtein = body.protein[body.protein.length - 1]?.y;

  // mini weight sparkline (last 28 points)
  const weightSpark = body.weight
    .slice(-28)
    .map((p) => Number(p.y))
    .filter((n) => Number.isFinite(n));

  const prCount = prs.maxWeight?.length || 0;

  // --- Workouts "next lift" preview
  const exercises = listExercises(workoutRows);
  const pickTodaysTarget = (names: string[]) => {
    const d = new Date();
    const seed = Number(
      String(d.getFullYear()) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0')
    );
    const idx = names.length ? seed % names.length : 0;
    return names[idx] || '';
  };
  const todaysLift = pickTodaysTarget(exercises);

  // --- Journal week preview (7 blocks, resets weekly)
  const journal = loadJournal();
  const journalDays = new Set(journal.map((e) => e.day));
  const week7 = weekKeysMonSun(new Date());
  const todayKeyWeek = dayKey(new Date());
  const todayWeekIdx = Math.max(0, week7.indexOf(todayKeyWeek));
  const weekValues = week7.map((k) => (journalDays.has(k) ? 1 : 0));

  // --- Recovery mini-grid (muscle recency-based fatigue)
  const exerciseMuscleMap = loadExerciseMuscleMap();
  const recoveryMini = computeMiniRecovery(
    workoutRows.map((r) => ({ date: r.date, exerciseName: r.exerciseName })),
    exerciseMuscleMap
  );

  // --- Intelligence mini
  const isJunk = (name?: string) => {
    const n = String(name || '').toLowerCase().trim();
    if (!n) return true;
    return (
      n === 'swim' ||
      n === 'weight' ||
      n.includes('calories') ||
      n.includes('protein') ||
      n === 'read' ||
      n.includes('grams of') ||
      n.includes('incline walk')
    );
  };

  const pickFirst = (arr?: any[]) => (arr || []).find((x) => x && !isJunk(x.exerciseName));

  const topMax = pickFirst(prs.maxWeight);
  const top1rm = pickFirst(prs.bestEst1RM);
  const topVol = pickFirst(prs.bestVolume);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="page-header">
        <h1 className="page-title">Hub</h1>
      </div>

      <div className="grid grid-2">
        <HubCard title="Consistency" href="/consistency" gridValues={setsGrid} gridHighlightIndex={todayIdx28} />
        <HubCard title="Habits" href="/habits" gridValues={habitGrid} gridHighlightIndex={todayIdx28} />
        <HubCard title="Body" href="/body" sparkValues={weightSpark} sparkColor="#f59e0b" />
        <HubCard
          title="Intelligence"
          href="/intelligence"
          bottom={
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {topMax ? (
                <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
                  <span style={{ color: '#86efac', fontSize: 10, fontWeight: 900, letterSpacing: 0.6 }}>MAX</span>
                  <span style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11 }}>
                    {topMax.exerciseName}: <b>{topMax.weight}</b> × <b>{topMax.reps}</b>
                  </span>
                </div>
              ) : null}
              {top1rm ? (
                <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
                  <span style={{ color: '#60a5fa', fontSize: 10, fontWeight: 900, letterSpacing: 0.6 }}>1RM</span>
                  <span style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11 }}>
                    {top1rm.exerciseName}: <b>{Math.round(top1rm.value)}</b>
                  </span>
                </div>
              ) : null}
              {topVol ? (
                <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
                  <span style={{ color: '#f59e0b', fontSize: 10, fontWeight: 900, letterSpacing: 0.6 }}>VOL</span>
                  <span style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11 }}>
                    {topVol.exerciseName}: <b>{Math.round(topVol.value)}</b>
                  </span>
                </div>
              ) : null}
            </div>
          }
        />
      </div>

      <div className="grid grid-2">
        <HubCard
          title="Workouts"
          href="/workouts"
          badge="data"
          bottom={
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ color: 'rgba(255,255,255,0.55)', fontSize: 12 }}>Next lift</div>
              <div style={{ fontSize: 16, fontWeight: 900, color: 'rgba(255,255,255,0.92)' }}>{todaysLift || '—'}</div>
            </div>
          }
        />
        <HubCard title="Recovery" href="/recovery" bottom={<MiniRecoveryBody fatigueByMuscle={recoveryMini.fatigueByMuscle} />} />
      </div>

      <div className="grid grid-2">
        <HubCard
          title="Journal"
          href="/journal"
          bottom={
            <div>
              <MiniWeek7 values={weekValues} highlightIndex={todayWeekIdx} />
              <div style={{ marginTop: 10, color: 'rgba(255,255,255,0.65)', fontSize: 12 }}>This week</div>
            </div>
          }
        />
      </div>
    </div>
  );
}
