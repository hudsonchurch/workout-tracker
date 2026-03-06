# Workout Tracker — Iterations Log

Goal: ship improvements in small, reviewable slices.

## Iteration 1 — Homepage Exercise Dashboard (top-20 + sort/filter + sparklines)
- Homepage now focuses on your most-trained exercises (top 20), not just search.
- Category filters: Chest/Back, Arms, Legs, Accessories, All.
- Sort + metric controls + sparkline trend graphs.

## Iteration 2 — Fix homepage staleness (no cached “Most recent”)
- Force `/` to be dynamic (`force-dynamic`, `revalidate=0`) so it always reflects latest CSV/manual data.

## Iteration 3 — Green sparklines + range control
- Sparklines switched to visible green.
- Added Range selector (1m/3m/6m/1y/all).

## Iteration 4 — Persist dashboard settings
- Persist category/sort/metric/range in localStorage so your view stays consistent.

## Iteration 5 — Quick Log (add set) from homepage
- Add a lightweight modal to log a set without leaving the dashboard.
- Update the add-set form so you can log "Now" (no ISO timestamp typing).

## Iteration 6 — Exercise Relationship Graph (MVP: lagged correlations + related exercises)
**Goal:** show "related exercises" based on your own history (weekly aggregated) with optional time lag.

## Iteration 7 — Journal voice notes (attach audio + playback)
**Goal:** when you send a journal voice note, store the **audio file** + transcript, and show a **Play** button on the journal entry.

### Scope (MVP)
- Accept an audio file path/id alongside the text entry.
- Journal UI: show a play button + duration (if available).
- Keep transcript as the main text (searchable).

### Scope (MVP)
- Weekly aggregation per exercise (per ISO week): peak e1RM, total volume, sets, sessions.
- Lagged Pearson correlations (lags 0–6 weeks) between weekly trends.
- Surface on each exercise page: **Related exercises** list (top N, positive only to start) with the lag.

### Notes
- This ships as an on-demand calculation first (no cron, no DB) using your existing CSV data.
- Later iterations can add: skip→stall analysis, p-values, graph UI.

## Iteration 8 — Navigation + swim classification fix
- Added a `← Back` link on the **Workouts** page to match **Intelligence**.
- Fixed classification for swim entries ("free" / swim routines) so they are treated as **duration-based** and excluded from strength intelligence metrics.
