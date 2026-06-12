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
import Ring from "@/components/Ring";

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

const IOS = {
  green: "#30D158",
  yellow: "#FFD60A",
  red: "#FF453A",
  blue: "#0A84FF",
  teal: "#64D2FF",
  mint: "#66D4CF",
  pink: "#FF375F",
  purple: "#BF5AF2",
  indigo: "#5E5CE6",
  lavender: "#D8B9FA",
  orange: "#FF9F0A",
  grid: "rgba(255,255,255,0.05)",
  tick: "rgba(235,235,245,0.35)",
};

function recoveryColor(v: number | null | undefined): string {
  if (v == null) return "#3A3A3C";
  if (v >= 67) return IOS.green;
  if (v >= 34) return IOS.yellow;
  return IOS.red;
}

// Fixed locale so server and client render identical text (avoids hydration mismatch)
const fmtDay = (d: string) =>
  new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
const fmtLabel = (label: unknown) => fmtDay(String(label));

const fmtHours = (h: number | null | undefined) => {
  if (h == null) return "–";
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60);
  return `${hh}:${String(mm).padStart(2, "0")}`;
};

const tooltipStyle = {
  backgroundColor: "#1C1C1E",
  border: "0.5px solid rgba(255,255,255,0.1)",
  borderRadius: 14,
  fontSize: 12,
  boxShadow: "0 8px 28px rgba(0,0,0,0.5)",
};

const tick = { fontSize: 10.5, fill: IOS.tick };

function Panel({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="card p-4">
      <h2 className="text-[0.95rem] font-semibold">{title}</h2>
      {sub && <p className="mb-2 text-xs text-ios-label2">{sub}</p>}
      <div className={sub ? "" : "mt-2"}>{children}</div>
    </section>
  );
}

const sportColor = (sport: string): string => {
  const s = sport.toLowerCase();
  if (s.includes("run")) return IOS.teal;
  if (s.includes("lift") || s.includes("weight") || s.includes("strength")) return IOS.orange;
  if (s.includes("walk") || s.includes("hik")) return IOS.green;
  if (s.includes("cycl") || s.includes("bike")) return IOS.indigo;
  return IOS.purple;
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
  // Local-timezone timestamp differs between server (UTC) and browser, so only
  // render it after mount to keep server and client HTML identical.
  const [syncedLabel, setSyncedLabel] = useState<string | null>(null);
  useEffect(() => {
    setSyncedLabel(
      lastSyncedAt
        ? `Synced ${new Date(lastSyncedAt).toLocaleString(undefined, {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          })}`
        : "Not synced yet"
    );
  }, [lastSyncedAt]);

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
    runSync(!justConnected);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visible = useMemo(() => days.slice(-range), [days, range]);
  const latest = days[days.length - 1] ?? null;
  const latestRec = [...days].reverse().find((d) => d.recovery != null) ?? null;

  const visibleWorkouts = useMemo(() => {
    const cutoff = new Date(Date.now() - range * 24 * 3600 * 1000).toISOString().slice(0, 10);
    return workouts.filter((w) => w.date >= cutoff);
  }, [workouts, range]);

  const avg = (sel: (d: DayRow) => number | null | undefined): number | null => {
    const vals = visible.map(sel).filter((v): v is number => v != null);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  };

  const recovery = latestRec?.recovery ?? null;
  const strain = latest?.strain ?? null;
  const sleepPerf = latest?.sleepPerformance ?? null;

  return (
    <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6">
      {/* Header */}
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="large-title">Overview</h1>
          <p className="mt-0.5 min-h-4 text-xs text-ios-label3">{syncedLabel}</p>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="segmented">
            {RANGES.map((r) => (
              <button key={r} onClick={() => setRange(r)} className={range === r ? "active" : ""}>
                {r}d
              </button>
            ))}
          </div>
          <button
            onClick={() => runSync(false)}
            disabled={syncing}
            className="rounded-full bg-ios-card2 p-2 text-ios-label2 transition active:scale-90 disabled:opacity-40"
            aria-label="Sync now"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className={syncing ? "animate-spin" : ""}>
              <path
                d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 1.5v3h-3"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </header>

      {syncMsg && (
        <p className="mb-4 rounded-2xl bg-ios-card px-4 py-2.5 text-sm text-ios-teal">{syncMsg}</p>
      )}

      {/* Rings */}
      <section className="card mb-4 px-4 py-5">
        <div className="grid grid-cols-3 gap-2">
          <div className="flex flex-col items-center gap-2">
            <Ring value={(recovery ?? 0) / 100} color={recoveryColor(recovery)} size={96} stroke={10}>
              <span className="text-xl font-bold" style={{ color: recoveryColor(recovery) }}>
                {recovery != null ? Math.round(recovery) : "–"}
              </span>
              <span className="text-[0.6rem] text-ios-label3">%</span>
            </Ring>
            <span className="text-xs font-medium text-ios-label2">Recovery</span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <Ring value={(strain ?? 0) / 21} color={IOS.blue} size={96} stroke={10}>
              <span className="text-xl font-bold text-ios-blue">{strain != null ? strain.toFixed(1) : "–"}</span>
              <span className="text-[0.6rem] text-ios-label3">/ 21</span>
            </Ring>
            <span className="text-xs font-medium text-ios-label2">Strain</span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <Ring value={(sleepPerf ?? 0) / 100} color={IOS.purple} size={96} stroke={10}>
              <span className="text-xl font-bold text-ios-purple">{fmtHours(latest?.sleepHours)}</span>
              <span className="text-[0.6rem] text-ios-label3">
                {sleepPerf != null ? `${Math.round(sleepPerf)}% perf` : "sleep"}
              </span>
            </Ring>
            <span className="text-xs font-medium text-ios-label2">Sleep</span>
          </div>
        </div>
        <div className="hairline-t mt-5 grid grid-cols-3 gap-2 pt-4 text-center">
          <div>
            <div className="text-lg font-semibold text-ios-mint">
              {latestRec?.hrv != null ? Math.round(latestRec.hrv) : "–"}
              <span className="ml-0.5 text-[0.65rem] font-normal text-ios-label3">ms</span>
            </div>
            <div className="text-[0.65rem] text-ios-label3">
              HRV{avg((d) => d.hrv) != null && ` · avg ${Math.round(avg((d) => d.hrv)!)}`}
            </div>
          </div>
          <div>
            <div className="text-lg font-semibold text-ios-pink">
              {latestRec?.rhr != null ? Math.round(latestRec.rhr) : "–"}
              <span className="ml-0.5 text-[0.65rem] font-normal text-ios-label3">bpm</span>
            </div>
            <div className="text-[0.65rem] text-ios-label3">
              RHR{avg((d) => d.rhr) != null && ` · avg ${Math.round(avg((d) => d.rhr)!)}`}
            </div>
          </div>
          <div>
            <div className="text-lg font-semibold text-ios-orange">
              {latest?.calories != null ? latest.calories.toLocaleString() : "–"}
              <span className="ml-0.5 text-[0.65rem] font-normal text-ios-label3">kcal</span>
            </div>
            <div className="text-[0.65rem] text-ios-label3">
              Calories{avg((d) => d.calories) != null && ` · avg ${Math.round(avg((d) => d.calories)!).toLocaleString()}`}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Recovery & Strain">
          <ResponsiveContainer width="100%" height={250}>
            <ComposedChart data={visible} margin={{ top: 5, right: 5, left: -22, bottom: 0 }}>
              <CartesianGrid stroke={IOS.grid} vertical={false} />
              <XAxis dataKey="date" tickFormatter={fmtDay} tick={tick} minTickGap={26} axisLine={false} tickLine={false} />
              <YAxis yAxisId="rec" domain={[0, 100]} tick={tick} axisLine={false} tickLine={false} />
              <YAxis yAxisId="strain" orientation="right" domain={[0, 21]} hide />
              <Tooltip contentStyle={tooltipStyle} labelFormatter={fmtLabel} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
              <Bar yAxisId="rec" dataKey="recovery" name="Recovery %" radius={[5, 5, 0, 0]}>
                {visible.map((d) => (
                  <Cell key={d.date} fill={recoveryColor(d.recovery)} />
                ))}
              </Bar>
              <Line
                yAxisId="strain"
                type="monotone"
                dataKey="strain"
                name="Strain"
                stroke={IOS.blue}
                strokeWidth={2.5}
                dot={false}
                connectNulls
              />
            </ComposedChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="HRV & Resting HR">
          <ResponsiveContainer width="100%" height={250}>
            <ComposedChart data={visible} margin={{ top: 5, right: 5, left: -22, bottom: 0 }}>
              <CartesianGrid stroke={IOS.grid} vertical={false} />
              <XAxis dataKey="date" tickFormatter={fmtDay} tick={tick} minTickGap={26} axisLine={false} tickLine={false} />
              <YAxis yAxisId="hrv" tick={tick} axisLine={false} tickLine={false} />
              <YAxis yAxisId="rhr" orientation="right" tick={tick} width={30} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltipStyle} labelFormatter={fmtLabel} />
              <Legend wrapperStyle={{ fontSize: 11, color: IOS.tick }} iconType="circle" iconSize={7} />
              <Line yAxisId="hrv" type="monotone" dataKey="hrv" name="HRV (ms)" stroke={IOS.mint} strokeWidth={2.5} dot={false} connectNulls />
              <Line yAxisId="rhr" type="monotone" dataKey="rhr" name="RHR (bpm)" stroke={IOS.pink} strokeWidth={2.5} dot={false} connectNulls />
            </ComposedChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Sleep" sub="stages vs need">
          <ResponsiveContainer width="100%" height={250}>
            <ComposedChart data={visible} margin={{ top: 5, right: 5, left: -22, bottom: 0 }}>
              <CartesianGrid stroke={IOS.grid} vertical={false} />
              <XAxis dataKey="date" tickFormatter={fmtDay} tick={tick} minTickGap={26} axisLine={false} tickLine={false} />
              <YAxis tick={tick} unit="h" axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={tooltipStyle}
                labelFormatter={fmtLabel}
                formatter={(v) => (typeof v === "number" ? fmtHours(v) : (v as string))}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} iconType="circle" iconSize={7} />
              <Bar dataKey="swsHours" name="Deep" stackId="sleep" fill={IOS.indigo} />
              <Bar dataKey="remHours" name="REM" stackId="sleep" fill={IOS.purple} />
              <Bar dataKey="lightHours" name="Light" stackId="sleep" fill={IOS.lavender} radius={[5, 5, 0, 0]} />
              <Line
                type="monotone"
                dataKey="sleepNeedHours"
                name="Need"
                stroke={IOS.orange}
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={false}
                connectNulls
              />
            </ComposedChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Calories burned">
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={visible} margin={{ top: 5, right: 5, left: -12, bottom: 0 }}>
              <CartesianGrid stroke={IOS.grid} vertical={false} />
              <XAxis dataKey="date" tickFormatter={fmtDay} tick={tick} minTickGap={26} axisLine={false} tickLine={false} />
              <YAxis tick={tick} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltipStyle} labelFormatter={fmtLabel} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
              <Bar dataKey="calories" name="kcal" fill={IOS.orange} radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>
      </div>

      {/* Workouts */}
      <section className="card mt-4 overflow-hidden">
        <div className="px-4 pb-1 pt-4">
          <h2 className="text-[0.95rem] font-semibold">Workouts</h2>
          <p className="text-xs text-ios-label2">{visibleWorkouts.length} in the last {range} days</p>
        </div>
        {visibleWorkouts.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-ios-label3">No workouts in this range.</p>
        ) : (
          <div className="mt-2">
            {visibleWorkouts.map((w) => (
              <div key={w.id} className="hairline-t flex items-center gap-3 px-4 py-3 first:border-t-0">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[0.7rem] font-bold uppercase"
                  style={{ backgroundColor: sportColor(w.sport) + "26", color: sportColor(w.sport) }}
                >
                  {w.sport.replace(/_/g, " ").slice(0, 2)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[0.92rem] font-medium capitalize">
                    {w.sport.replace(/_/g, " ")}
                  </div>
                  <div className="text-xs text-ios-label3">
                    {fmtDay(w.date)} · {w.durationMin} min
                    {w.distanceKm != null && w.distanceKm > 0 && ` · ${w.distanceKm.toFixed(1)} km`}
                    {w.avgHeartRate != null && ` · ${w.avgHeartRate} bpm avg`}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[0.95rem] font-semibold text-ios-blue">{w.strain?.toFixed(1) ?? "–"}</div>
                  <div className="text-[0.65rem] text-ios-label3">{w.calories != null ? `${w.calories.toLocaleString()} kcal` : "strain"}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
