"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  CartesianGrid,
  Legend,
} from "recharts";

export interface DayRow {
  date: string;
  recovery?: number | null;
  hrv?: number | null;
  rhr?: number | null;
  spo2?: number | null;
  skinTemp?: number | null;
  strain?: number | null;
  calories?: number | null;
  sleepHours?: number | null;
  lightHours?: number | null;
  swsHours?: number | null;
  remHours?: number | null;
  awakeHours?: number | null;
  sleepNeedHours?: number | null;
  sleepPerformance?: number | null;
  respiratoryRate?: number | null;
}

export interface WorkoutRow {
  id: string;
  date: string;
  sport: string;
  strain: number | null;
  durationMin: number;
  avgHeartRate: number | null;
  maxHeartRate: number | null;
  calories: number | null;
  distanceKm: number | null;
}

const RANGES = [7, 30, 90] as const;

function recoveryColor(v: number | null | undefined): string {
  if (v == null) return "#3f4854";
  if (v >= 67) return "#22c55e";
  if (v >= 34) return "#eab308";
  return "#ef4444";
}

const fmtDay = (d: string) =>
  new Date(d + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });

// Recharts passes the tooltip label as ReactNode; ours is always a date string.
const fmtLabel = (label: unknown) => fmtDay(String(label));

const fmtHours = (h: number | null | undefined) => {
  if (h == null) return "–";
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60);
  return `${hh}:${String(mm).padStart(2, "0")}`;
};

function Card({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: string;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
      <div className="text-xs uppercase tracking-wide text-white/45">{label}</div>
      <div className="mt-1 text-2xl font-semibold" style={accent ? { color: accent } : undefined}>
        {value}
      </div>
      {sub && <div className="mt-0.5 text-xs text-white/45">{sub}</div>}
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-white/5 p-4">
      <h2 className="mb-3 text-sm font-medium text-white/70">{title}</h2>
      {children}
    </section>
  );
}

const tooltipStyle = {
  backgroundColor: "#151b23",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: 12,
  fontSize: 12,
};

export default function Dashboard({
  days,
  workouts,
  lastSyncedAt,
  justConnected,
}: {
  days: DayRow[];
  workouts: WorkoutRow[];
  lastSyncedAt: string | null;
  justConnected: boolean;
}) {
  const router = useRouter();
  const [range, setRange] = useState<(typeof RANGES)[number]>(30);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  async function runSync(ifStale: boolean) {
    setSyncing(true);
    setSyncMsg(justConnected && !ifStale ? "Pulling your WHOOP history — first sync can take a minute…" : null);
    try {
      const res = await fetch(`/api/sync${ifStale ? "?ifStale=1" : ""}`);
      const body = await res.json();
      if (res.ok && !body.skipped) router.refresh();
      if (!res.ok) setSyncMsg(`Sync failed: ${body.error ?? res.status}`);
      else setSyncMsg(null);
    } catch {
      setSyncMsg("Sync failed — network error.");
    } finally {
      setSyncing(false);
    }
  }

  useEffect(() => {
    // First load after connecting: full backfill. Otherwise refresh if stale.
    runSync(!justConnected);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visible = useMemo(() => days.slice(-range), [days, range]);
  const latest = days[days.length - 1] ?? null;
  const latestWithRecovery = [...days].reverse().find((d) => d.recovery != null) ?? null;

  const visibleWorkouts = useMemo(() => {
    const cutoff = new Date(Date.now() - range * 24 * 3600 * 1000).toISOString().slice(0, 10);
    return workouts.filter((w) => w.date >= cutoff);
  }, [workouts, range]);

  const avg = (sel: (d: DayRow) => number | null | undefined): number | null => {
    const vals = visible.map(sel).filter((v): v is number => v != null);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  };

  return (
    <main className="mx-auto max-w-6xl p-4 pb-16 sm:p-6">
      {/* Header */}
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold sm:text-2xl">WHOOP Dashboard</h1>
          <p className="text-xs text-white/40">
            {lastSyncedAt
              ? `Last synced ${new Date(lastSyncedAt).toLocaleString(undefined, {
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}`
              : "Not synced yet"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex overflow-hidden rounded-lg border border-white/15 text-sm">
            {RANGES.map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`px-3 py-1.5 transition ${
                  range === r ? "bg-teal-500 font-medium text-black" : "text-white/60 hover:bg-white/10"
                }`}
              >
                {r}d
              </button>
            ))}
          </div>
          <button
            onClick={() => runSync(false)}
            disabled={syncing}
            className="rounded-lg border border-white/15 px-3 py-1.5 text-sm text-white/70 transition hover:bg-white/10 disabled:opacity-50"
          >
            {syncing ? "Syncing…" : "Sync"}
          </button>
        </div>
      </header>

      {syncMsg && (
        <p className="mb-4 rounded-lg bg-teal-500/10 px-3 py-2 text-sm text-teal-300">{syncMsg}</p>
      )}

      {/* Today cards */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Card
          label="Recovery"
          value={latestWithRecovery?.recovery != null ? `${Math.round(latestWithRecovery.recovery)}%` : "–"}
          accent={recoveryColor(latestWithRecovery?.recovery)}
          sub={avg((d) => d.recovery) != null ? `${Math.round(avg((d) => d.recovery)!)}% avg` : undefined}
        />
        <Card
          label="HRV"
          value={latestWithRecovery?.hrv != null ? `${Math.round(latestWithRecovery.hrv)} ms` : "–"}
          sub={avg((d) => d.hrv) != null ? `${Math.round(avg((d) => d.hrv)!)} ms avg` : undefined}
        />
        <Card
          label="Resting HR"
          value={latestWithRecovery?.rhr != null ? `${Math.round(latestWithRecovery.rhr)} bpm` : "–"}
          sub={avg((d) => d.rhr) != null ? `${Math.round(avg((d) => d.rhr)!)} bpm avg` : undefined}
        />
        <Card
          label="Strain"
          value={latest?.strain != null ? latest.strain.toFixed(1) : "–"}
          accent="#38bdf8"
          sub={avg((d) => d.strain) != null ? `${avg((d) => d.strain)!.toFixed(1)} avg` : undefined}
        />
        <Card
          label="Sleep"
          value={fmtHours(latest?.sleepHours)}
          accent="#a78bfa"
          sub={
            latest?.sleepPerformance != null
              ? `${Math.round(latest.sleepPerformance)}% performance`
              : undefined
          }
        />
        <Card
          label="Calories"
          value={latest?.calories != null ? latest.calories.toLocaleString() : "–"}
          sub={
            avg((d) => d.calories) != null
              ? `${Math.round(avg((d) => d.calories)!).toLocaleString()} avg`
              : undefined
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Recovery + strain */}
        <Panel title="Recovery & Strain">
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={visible} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="date" tickFormatter={fmtDay} tick={{ fontSize: 11, fill: "#8b949e" }} minTickGap={24} />
              <YAxis yAxisId="rec" domain={[0, 100]} tick={{ fontSize: 11, fill: "#8b949e" }} />
              <YAxis yAxisId="strain" orientation="right" domain={[0, 21]} hide />
              <Tooltip contentStyle={tooltipStyle} labelFormatter={fmtLabel} />
              <Bar yAxisId="rec" dataKey="recovery" name="Recovery %" radius={[4, 4, 0, 0]}>
                {visible.map((d) => (
                  <Cell key={d.date} fill={recoveryColor(d.recovery)} />
                ))}
              </Bar>
              <Line
                yAxisId="strain"
                type="monotone"
                dataKey="strain"
                name="Strain"
                stroke="#38bdf8"
                strokeWidth={2}
                dot={false}
                connectNulls
              />
            </ComposedChart>
          </ResponsiveContainer>
        </Panel>

        {/* HRV & RHR */}
        <Panel title="HRV & Resting Heart Rate">
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={visible} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="date" tickFormatter={fmtDay} tick={{ fontSize: 11, fill: "#8b949e" }} minTickGap={24} />
              <YAxis yAxisId="hrv" tick={{ fontSize: 11, fill: "#8b949e" }} />
              <YAxis yAxisId="rhr" orientation="right" tick={{ fontSize: 11, fill: "#8b949e" }} width={30} />
              <Tooltip contentStyle={tooltipStyle} labelFormatter={fmtLabel} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line
                yAxisId="hrv"
                type="monotone"
                dataKey="hrv"
                name="HRV (ms)"
                stroke="#16BFA6"
                strokeWidth={2}
                dot={false}
                connectNulls
              />
              <Line
                yAxisId="rhr"
                type="monotone"
                dataKey="rhr"
                name="RHR (bpm)"
                stroke="#f472b6"
                strokeWidth={2}
                dot={false}
                connectNulls
              />
            </ComposedChart>
          </ResponsiveContainer>
        </Panel>

        {/* Sleep stages */}
        <Panel title="Sleep (stages vs need)">
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={visible} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="date" tickFormatter={fmtDay} tick={{ fontSize: 11, fill: "#8b949e" }} minTickGap={24} />
              <YAxis tick={{ fontSize: 11, fill: "#8b949e" }} unit="h" />
              <Tooltip
                contentStyle={tooltipStyle}
                labelFormatter={fmtLabel}
                formatter={(v) => (typeof v === "number" ? fmtHours(v) : (v as string))}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="swsHours" name="Deep" stackId="sleep" fill="#7c3aed" />
              <Bar dataKey="remHours" name="REM" stackId="sleep" fill="#a78bfa" />
              <Bar dataKey="lightHours" name="Light" stackId="sleep" fill="#c4b5fd" radius={[4, 4, 0, 0]} />
              <Line
                type="monotone"
                dataKey="sleepNeedHours"
                name="Need"
                stroke="#f59e0b"
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={false}
                connectNulls
              />
            </ComposedChart>
          </ResponsiveContainer>
        </Panel>

        {/* Calories */}
        <Panel title="Calories burned">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={visible} margin={{ top: 5, right: 5, left: -10, bottom: 0 }}>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="date" tickFormatter={fmtDay} tick={{ fontSize: 11, fill: "#8b949e" }} minTickGap={24} />
              <YAxis tick={{ fontSize: 11, fill: "#8b949e" }} />
              <Tooltip contentStyle={tooltipStyle} labelFormatter={fmtLabel} />
              <Bar dataKey="calories" name="kcal" fill="#fb923c" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>
      </div>

      {/* Workouts */}
      <div className="mt-4">
        <Panel title={`Workouts (${visibleWorkouts.length})`}>
          {visibleWorkouts.length === 0 ? (
            <p className="py-6 text-center text-sm text-white/40">No workouts in this range.</p>
          ) : (
            <div className="-mx-4 overflow-x-auto px-4">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-white/40">
                    <th className="pb-2 pr-3 font-medium">Date</th>
                    <th className="pb-2 pr-3 font-medium">Activity</th>
                    <th className="pb-2 pr-3 font-medium">Strain</th>
                    <th className="pb-2 pr-3 font-medium">Duration</th>
                    <th className="pb-2 pr-3 font-medium">Avg HR</th>
                    <th className="pb-2 pr-3 font-medium">Max HR</th>
                    <th className="pb-2 font-medium">kcal</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleWorkouts.map((w) => (
                    <tr key={w.id} className="border-t border-white/5">
                      <td className="py-2 pr-3 whitespace-nowrap text-white/60">{fmtDay(w.date)}</td>
                      <td className="py-2 pr-3 font-medium capitalize">
                        {w.sport.replace(/_/g, " ")}
                        {w.distanceKm != null && w.distanceKm > 0 && (
                          <span className="ml-1 text-xs text-white/40">{w.distanceKm.toFixed(1)} km</span>
                        )}
                      </td>
                      <td className="py-2 pr-3 text-sky-400">{w.strain?.toFixed(1) ?? "–"}</td>
                      <td className="py-2 pr-3">{w.durationMin} min</td>
                      <td className="py-2 pr-3">{w.avgHeartRate ?? "–"}</td>
                      <td className="py-2 pr-3">{w.maxHeartRate ?? "–"}</td>
                      <td className="py-2">{w.calories?.toLocaleString() ?? "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </main>
  );
}
