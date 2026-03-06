# Workout Tracker (CSV)

Local-only Next.js app that reads your workout CSV export and shows:
- PRs (max weight by exercise)
- Exercise history (sets over time)
- Routine summary

## Run
```bash
cd workout-tracker/app
npm run dev
```
Then open http://localhost:3050

## Data
Default CSV path (auto-detected first match):
- `workout-tracker/data/workouts.csv`
- `workout-tracker/data/manual.csv`
- `vault/inbox/file_7---834304f7-e893-4536-9529-d3c607e51229.csv`

You can change via env:
- `WORKOUT_CSV_PATH=/path/to/file.csv`

Habit CSV path (auto-detected first match):
- `workout-tracker/data/habits.csv`
- `workout-tracker/data/habit.csv`
- `vault/inbox/habits.csv`

Override:
- `HABIT_CSV_PATH=/path/to/habits.csv`
