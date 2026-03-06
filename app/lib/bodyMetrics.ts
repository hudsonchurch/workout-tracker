import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'csv-parse/sync';

const WORKSPACE =
  process.env.WORKSPACE_DIR ||
  path.resolve(process.cwd(), '..', '..');
const DEFAULT_CSV = path.join(WORKSPACE, 'vault/inbox/file_7---834304f7-e893-4536-9529-d3c607e51229.csv');

function toNum(x: any): number {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

function getCsvPath() {
  return process.env.WORKOUT_CSV_PATH || DEFAULT_CSV;
}

function manualCsvPath() {
  return path.join(WORKSPACE, 'workout-tracker', 'data', 'manual.csv');
}

function loadCsv(csvPath: string): any[] {
  if (!fs.existsSync(csvPath)) return [];
  const raw = fs.readFileSync(csvPath, 'utf8');
  return parse(raw, { columns: true, skip_empty_lines: true, trim: true });
}

export type BodyPoint = { x: string; y: number };

export type BodySeries = {
  weight: BodyPoint[];
  calories: BodyPoint[];
  protein: BodyPoint[];
};

function normalizeName(s: string) {
  return String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function loadBodySeries(): BodySeries {
  const main = loadCsv(getCsvPath()).map((r) => ({ ...r, __source: 'main' }));
  const manual = loadCsv(manualCsvPath()).map((r) => ({ ...r, __source: 'manual' }));
  const records = [...main, ...manual];

  const out: BodySeries = { weight: [], calories: [], protein: [] };

  // Optional extra imports (for historical bodyweight not present in Strong export)
  const importPath = path.join(WORKSPACE, 'workout-tracker', 'data', 'bodyweight-import.csv');
  if (fs.existsSync(importPath)) {
    try {
      const imp = loadCsv(importPath);
      for (const r of imp) {
        const date = String(r['date'] ?? r['Date'] ?? '').trim();
        const w = toNum(r['weight'] ?? r['Weight'] ?? 0);
        if (date && w) out.weight.push({ x: date, y: w });
      }
    } catch {}
  }

  for (const r of records) {
    const exercise = normalizeName(r['Exercise Name'] ?? r[' Exercise Name'] ?? '');
    const routine = normalizeName(r['Routine Name'] ?? r[' Routine Name'] ?? '');
    const date = String(r['Date'] ?? r[' Date'] ?? '').trim();
    if (!date) continue;

    const weight = toNum(r['Weight'] ?? r[' Weight'] ?? 0);

    // Heuristics based on your export naming
    if (routine === 'weight' && exercise === 'weight') {
      if (weight) out.weight.push({ x: date, y: weight });
      continue;
    }

    if (exercise === 'calories (10s)' || routine === 'calories (10s)' || exercise === 'calories') {
      // calories are stored in 10s (e.g., 231 => 2310 kcal)
      if (weight) out.calories.push({ x: date, y: weight * 10 });
      continue;
    }

    if (exercise === 'grams of protein' || routine === 'grams of protein' || exercise === 'protein') {
      if (weight) out.protein.push({ x: date, y: weight });
      continue;
    }
  }

  // sort ascending by time
  for (const k of Object.keys(out) as (keyof BodySeries)[]) {
    out[k] = out[k].slice().sort((a, b) => (a.x < b.x ? -1 : 1));
  }

  return out;
}
