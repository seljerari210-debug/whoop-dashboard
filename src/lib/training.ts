import { and, eq, gte, lt } from "drizzle-orm";
import {
  db,
  liftingExercises,
  liftingLog,
  runPlan,
  runLog,
  trainingSettings,
  workouts,
} from "@/lib/db";
import { localDate, mondayOf, addDays } from "@/lib/dates";

// From the Reference sheet of training-tracker.xlsx (WHOOP HR Reserve zones).
export const HR_ZONES = [
  { zone: 1, low: 113, high: 142, use: "Warm-up / recovery" },
  { zone: 2, low: 143, high: 157, use: "Easy + long runs live here" },
  { zone: 3, low: 158, high: 172, use: "Comfortably hard — limited" },
  { zone: 4, low: 173, high: 186, use: "Hard — later, sparingly" },
  { zone: 5, low: 187, high: 201, use: "All-out — not yet" },
];

export const KEY_RULES = [
  "Last set of every exercise → to true muscular failure.",
  "Beat last week: add reps to top of range, then add load (double progression).",
  "On run days, lift first. Strength gets the fresh nervous system.",
  "Talk test beats the watch — full sentences = right easy pace.",
  "Legs flat 2+ weeks → cut the long run, not leg work.",
  "Upper lifts stalling → add a set before adding intensity.",
  "Sharp / localized leg or foot pain → stop. Don't run through it.",
  "Protein ~1.6–2.2 g/kg bodyweight daily. Don't run a steep deficit.",
  "Every 5th–6th week = lighter deload on lifting + running.",
];

export interface LiftRow {
  id: number;
  day: string;
  dayTitle: string;
  daySubtitle: string | null;
  dayNote: string | null;
  name: string;
  target: string;
  done: boolean;
  weight: string | null;
  reps: string | null;
  notes: string | null;
}

export interface RunRow {
  planId: number;
  day: string;
  type: string;
  targetMin: number;
  hrLow: number;
  hrHigh: number;
  date: string; // concrete date this week
  done: boolean;
  actualMin: number | null;
  avgHr: number | null;
  notes: string | null;
  whoop: { durationMin: number; avgHr: number | null; strain: number | null; inZone: boolean | null } | null;
}

export interface TrainingWeek {
  weekStart: string;
  weekNum: number; // 1..4 within the run cycle
  lifts: LiftRow[];
  runs: RunRow[];
}

const RUN_DAY_OFFSET: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

export async function getTrainingWeek(weekStart?: string): Promise<TrainingWeek> {
  const ws = weekStart ?? mondayOf(new Date());

  const settingsRows = await db.select().from(trainingSettings).where(eq(trainingSettings.id, 1));
  const cycleStart = settingsRows[0]?.cycleStart ?? ws;
  const diffWeeks = Math.round(
    (new Date(ws + "T00:00:00Z").getTime() - new Date(cycleStart + "T00:00:00Z").getTime()) /
      (7 * 24 * 3600 * 1000)
  );
  const weekNum = ((diffWeeks % 4) + 4) % 4 + 1;

  const [exercises, liftLogs, plans, runLogs, weekWorkouts] = await Promise.all([
    db.select().from(liftingExercises).orderBy(liftingExercises.sortOrder),
    db.select().from(liftingLog).where(eq(liftingLog.weekStart, ws)),
    db.select().from(runPlan).where(eq(runPlan.week, weekNum)).orderBy(runPlan.sortOrder),
    db.select().from(runLog).where(eq(runLog.weekStart, ws)),
    db
      .select()
      .from(workouts)
      .where(and(gte(workouts.start, ws + "T00:00:00Z"), lt(workouts.start, addDays(ws, 7) + "T12:00:00Z"))),
  ]);

  const liftLogById = new Map(liftLogs.map((l) => [l.exerciseId, l]));
  const lifts: LiftRow[] = exercises.map((e) => {
    const log = liftLogById.get(e.id);
    return {
      id: e.id,
      day: e.day,
      dayTitle: e.dayTitle,
      daySubtitle: e.daySubtitle,
      dayNote: e.dayNote,
      name: e.name,
      target: e.target,
      done: log?.done ?? false,
      weight: log?.weight ?? null,
      reps: log?.reps ?? null,
      notes: log?.notes ?? null,
    };
  });

  // WHOOP runs this week, keyed by local date.
  const whoopRunsByDate = new Map<string, (typeof weekWorkouts)[number]>();
  for (const w of weekWorkouts) {
    if (!/run/i.test(w.sportName ?? "")) continue;
    const date = localDate(w.start, w.timezoneOffset);
    const existing = whoopRunsByDate.get(date);
    if (!existing || (w.strain ?? 0) > (existing.strain ?? 0)) whoopRunsByDate.set(date, w);
  }

  const runLogById = new Map(runLogs.map((l) => [l.planId, l]));
  const runs: RunRow[] = plans.map((p) => {
    const date = addDays(ws, RUN_DAY_OFFSET[p.day] ?? 0);
    const log = runLogById.get(p.id);
    const w = whoopRunsByDate.get(date);
    const whoop = w
      ? {
          durationMin: Math.round((new Date(w.end).getTime() - new Date(w.start).getTime()) / 60_000),
          avgHr: w.avgHeartRate,
          strain: w.strain,
          inZone: w.avgHeartRate == null ? null : w.avgHeartRate >= p.hrLow && w.avgHeartRate <= p.hrHigh,
        }
      : null;
    return {
      planId: p.id,
      day: p.day,
      type: p.type,
      targetMin: p.targetMin,
      hrLow: p.hrLow,
      hrHigh: p.hrHigh,
      date,
      done: log?.done ?? false,
      actualMin: log?.actualMin ?? null,
      avgHr: log?.avgHr ?? null,
      notes: log?.notes ?? null,
      whoop,
    };
  });

  return { weekStart: ws, weekNum, lifts, runs };
}

export interface LiftPatch {
  done?: boolean;
  weight?: string | null;
  reps?: string | null;
  notes?: string | null;
}

export async function upsertLiftLog(weekStart: string, exerciseId: number, patch: LiftPatch) {
  const row = { weekStart, exerciseId, ...patch, updatedAt: new Date() };
  await db
    .insert(liftingLog)
    .values(row)
    .onConflictDoUpdate({
      target: [liftingLog.weekStart, liftingLog.exerciseId],
      set: { ...patch, updatedAt: new Date() },
    });
}

export interface RunPatch {
  done?: boolean;
  actualMin?: number | null;
  avgHr?: number | null;
  notes?: string | null;
}

export async function upsertRunLog(weekStart: string, planId: number, patch: RunPatch) {
  const row = { weekStart, planId, ...patch, updatedAt: new Date() };
  await db
    .insert(runLog)
    .values(row)
    .onConflictDoUpdate({
      target: [runLog.weekStart, runLog.planId],
      set: { ...patch, updatedAt: new Date() },
    });
}
