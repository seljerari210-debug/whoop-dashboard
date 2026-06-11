import { desc, gte } from "drizzle-orm";
import { db, cycles, recoveries, sleeps, workouts } from "@/lib/db";
import { isConnected, lastSyncedAt } from "@/lib/whoop";
import { localDate } from "@/lib/dates";
import Dashboard, { type DayRow, type WorkoutRow } from "@/components/Dashboard";
import TabBar from "@/components/TabBar";

export const dynamic = "force-dynamic";

const kjToKcal = (kj: number | null) => (kj == null ? null : Math.round(kj / 4.184));
const msToHours = (v: number | null) => (v == null ? null : v / 3_600_000);

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; connect_error?: string }>;
}) {
  const { connected, connect_error } = await searchParams;

  const whoopConnected = await isConnected().catch(() => false);
  if (!whoopConnected) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <div className="card w-full max-w-md p-8 text-center">
          <h1 className="large-title mb-2">WHOOP</h1>
          <p className="mb-6 text-ios-label2">
            Connect your WHOOP account to pull in your recovery, sleep, strain and workouts.
          </p>
          {connect_error && (
            <p className="mb-4 rounded-2xl bg-ios-red/15 px-3 py-2 text-sm text-ios-red">
              Connection failed ({connect_error}). Please try again.
            </p>
          )}
          <a
            href="/api/whoop/connect"
            className="inline-block rounded-full bg-ios-blue px-7 py-3 font-semibold text-white transition active:scale-95"
          >
            Connect WHOOP
          </a>
        </div>
      </main>
    );
  }

  const since = new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString();

  const [cycleRows, recoveryRows, sleepRows, workoutRows, synced] = await Promise.all([
    db.select().from(cycles).where(gte(cycles.start, since)).orderBy(desc(cycles.start)),
    db.select().from(recoveries),
    db.select().from(sleeps).where(gte(sleeps.end, since)).orderBy(desc(sleeps.end)),
    db.select().from(workouts).where(gte(workouts.start, since)).orderBy(desc(workouts.start)),
    lastSyncedAt().catch(() => null),
  ]);

  const recoveryByCycle = new Map(recoveryRows.map((r) => [r.cycleId, r]));
  const days = new Map<string, DayRow>();
  const day = (date: string): DayRow => {
    let d = days.get(date);
    if (!d) {
      d = { date };
      days.set(date, d);
    }
    return d;
  };

  for (const c of cycleRows) {
    const d = day(localDate(c.start, c.timezoneOffset));
    d.strain = c.strain ?? d.strain;
    d.calories = kjToKcal(c.kilojoule) ?? d.calories;
    const r = recoveryByCycle.get(c.id);
    if (r) {
      d.recovery = r.recoveryScore ?? d.recovery;
      d.hrv = r.hrvRmssdMilli ?? d.hrv;
      d.rhr = r.restingHeartRate ?? d.rhr;
      d.spo2 = r.spo2Percentage ?? d.spo2;
      d.skinTemp = r.skinTempCelsius ?? d.skinTemp;
    }
  }

  for (const s of sleepRows) {
    if (s.nap) continue; // naps excluded from the nightly chart
    const d = day(localDate(s.end, s.timezoneOffset));
    const asleep =
      (s.totalLightMilli ?? 0) + (s.totalSwsMilli ?? 0) + (s.totalRemMilli ?? 0);
    d.sleepHours = msToHours(asleep) ?? d.sleepHours;
    d.lightHours = msToHours(s.totalLightMilli) ?? d.lightHours;
    d.swsHours = msToHours(s.totalSwsMilli) ?? d.swsHours;
    d.remHours = msToHours(s.totalRemMilli) ?? d.remHours;
    d.awakeHours = msToHours(s.totalAwakeMilli) ?? d.awakeHours;
    d.sleepNeedHours = msToHours(s.sleepNeededMilli) ?? d.sleepNeedHours;
    d.sleepPerformance = s.performancePct ?? d.sleepPerformance;
    d.respiratoryRate = s.respiratoryRate ?? d.respiratoryRate;
  }

  const dayRows = [...days.values()].sort((a, b) => a.date.localeCompare(b.date));

  const workoutList: WorkoutRow[] = workoutRows.slice(0, 50).map((w) => ({
    id: w.id,
    date: localDate(w.start, w.timezoneOffset),
    sport: w.sportName ?? "Workout",
    strain: w.strain,
    durationMin: Math.round(
      (new Date(w.end).getTime() - new Date(w.start).getTime()) / 60_000
    ),
    avgHeartRate: w.avgHeartRate,
    maxHeartRate: w.maxHeartRate,
    calories: kjToKcal(w.kilojoule),
    distanceKm: w.distanceMeter == null ? null : w.distanceMeter / 1000,
  }));

  return (
    <>
      <Dashboard
        days={dayRows}
        workouts={workoutList}
        lastSyncedAt={synced?.toISOString() ?? null}
        justConnected={connected === "1"}
      />
      <TabBar />
    </>
  );
}
