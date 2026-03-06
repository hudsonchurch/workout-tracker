import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const WORKSPACE = process.env.WORKSPACE_DIR || '/home/huddo/.openclaw/workspace';
const DATA_DIR = path.join(WORKSPACE, 'workout-tracker', 'data');
const GOALS_PATH = path.join(DATA_DIR, 'goals.json');

type Goal = {
  exerciseName: string;
  targetWeight?: number;
  targetReps?: number;
  targetEst1RM?: number;
  updatedAt?: string;
};

function readGoals(): Record<string, Goal> {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(GOALS_PATH)) return {};
  try {
    return JSON.parse(fs.readFileSync(GOALS_PATH, 'utf8')) || {};
  } catch {
    return {};
  }
}

function writeGoals(goals: Record<string, Goal>) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(GOALS_PATH, JSON.stringify(goals, null, 2) + '\n', 'utf8');
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const exercise = (searchParams.get('exercise') || '').trim();
  const goals = readGoals();

  if (exercise) {
    const key = exercise.toLowerCase();
    return NextResponse.json({ ok: true, goal: goals[key] || null });
  }

  return NextResponse.json({ ok: true, goals: Object.values(goals) });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const exerciseName = String(body.exerciseName || '').trim();
  if (!exerciseName) return NextResponse.json({ ok: false, error: 'exerciseName is required' }, { status: 400 });

  const targetWeight = body.targetWeight != null ? Number(body.targetWeight) : undefined;
  const targetReps = body.targetReps != null ? Number(body.targetReps) : undefined;
  const targetEst1RM = body.targetEst1RM != null ? Number(body.targetEst1RM) : undefined;

  const goals = readGoals();
  goals[exerciseName.toLowerCase()] = {
    exerciseName,
    targetWeight: Number.isFinite(targetWeight as any) ? targetWeight : undefined,
    targetReps: Number.isFinite(targetReps as any) ? targetReps : undefined,
    targetEst1RM: Number.isFinite(targetEst1RM as any) ? targetEst1RM : undefined,
    updatedAt: new Date().toISOString(),
  };

  writeGoals(goals);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const body = await req.json().catch(() => ({}));
  const exerciseName = String(body.exerciseName || '').trim();
  if (!exerciseName) return NextResponse.json({ ok: false, error: 'exerciseName is required' }, { status: 400 });

  const goals = readGoals();
  delete goals[exerciseName.toLowerCase()];
  writeGoals(goals);
  return NextResponse.json({ ok: true });
}
