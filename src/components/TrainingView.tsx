"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Ring from "@/components/Ring";
import type { TrainingWeek, LiftRow, RunRow } from "@/lib/training";

// Fixed locale so server and client render identical text (avoids hydration mismatch)
const fmtDate = (ymd: string) =>
  new Date(ymd + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });

async function post(body: unknown) {
  await fetch("/api/training", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function CheckCircle({ done }: { done: boolean }) {
  return (
    <span
      className={`check-circle flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full border-[1.5px] ${
        done ? "border-ios-green bg-ios-green" : "border-ios-fill bg-transparent"
      }`}
    >
      {done && (
        <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
          <path d="M2.5 7L5.2 9.7L10.5 3.5" stroke="black" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}

function Field({
  label,
  value,
  placeholder,
  onCommit,
  width = "w-24",
}: {
  label: string;
  value: string;
  placeholder: string;
  onCommit: (v: string) => void;
  width?: string;
}) {
  const [v, setV] = useState(value);
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[0.65rem] font-medium uppercase tracking-wider text-ios-label3">{label}</span>
      <input
        className={`${width} rounded-xl bg-ios-card2 px-3 py-2 text-[0.9rem] text-white placeholder:text-ios-label3 focus:ring-2 focus:ring-ios-blue/60`}
        value={v}
        placeholder={placeholder}
        onChange={(e) => setV(e.target.value)}
        onBlur={() => v !== value && onCommit(v)}
        enterKeyHint="done"
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
      />
    </label>
  );
}

function LiftRowView({
  lift,
  weekStart,
  onPatch,
}: {
  lift: LiftRow;
  weekStart: string;
  onPatch: (id: number, patch: Partial<LiftRow>) => void;
}) {
  const [open, setOpen] = useState(false);
  const hasLog = lift.weight || lift.reps || lift.notes;

  const toggle = () => {
    const done = !lift.done;
    onPatch(lift.id, { done });
    void post({ kind: "lift", id: lift.id, weekStart, patch: { done } });
  };

  const commit = (patch: Record<string, string | null>) => {
    onPatch(lift.id, patch as Partial<LiftRow>);
    void post({ kind: "lift", id: lift.id, weekStart, patch });
  };

  return (
    <div className="hairline-t first:border-t-0">
      <div className="flex items-center gap-3 px-4 py-3">
        <button onClick={toggle} aria-label={lift.done ? "Mark not done" : "Mark done"}>
          <CheckCircle done={lift.done} />
        </button>
        <button className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left" onClick={() => setOpen(!open)}>
          <div className="min-w-0">
            <div className={`truncate text-[0.95rem] ${lift.done ? "text-ios-label3 line-through decoration-ios-label3/50" : "text-white"}`}>
              {lift.name}
            </div>
            {hasLog && !open && (
              <div className="truncate text-xs text-ios-label3">
                {[lift.weight && `${lift.weight}`, lift.reps && `${lift.reps} reps`, lift.notes]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="text-[0.8rem] text-ios-label2">{lift.target}</span>
            <svg
              width="14"
              height="14"
              viewBox="0 0 14 14"
              className={`text-ios-label3 transition-transform duration-200 ${open ? "rotate-90" : ""}`}
            >
              <path d="M5 3l4 4-4 4" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </button>
      </div>
      {open && (
        <div className="flex flex-wrap gap-3 px-4 pb-4 pl-[3.4rem]">
          <Field label="Weight" value={lift.weight ?? ""} placeholder="e.g. 60 kg" onCommit={(v) => commit({ weight: v || null })} />
          <Field label="Reps" value={lift.reps ?? ""} placeholder="e.g. 8/7/6" onCommit={(v) => commit({ reps: v || null })} />
          <Field label="Notes" value={lift.notes ?? ""} placeholder="optional" width="w-44" onCommit={(v) => commit({ notes: v || null })} />
        </div>
      )}
    </div>
  );
}

function RunRowView({
  run,
  weekStart,
  onPatch,
}: {
  run: RunRow;
  weekStart: string;
  onPatch: (planId: number, patch: Partial<RunRow>) => void;
}) {
  const [open, setOpen] = useState(false);

  const toggle = () => {
    const done = !run.done;
    onPatch(run.planId, { done });
    void post({ kind: "run", id: run.planId, weekStart, patch: { done } });
  };

  const commit = (patch: Record<string, string | number | boolean | null>) => {
    onPatch(run.planId, patch as Partial<RunRow>);
    void post({ kind: "run", id: run.planId, weekStart, patch });
  };

  const useWhoop = () => {
    if (!run.whoop) return;
    commit({ done: true, actualMin: run.whoop.durationMin, avgHr: run.whoop.avgHr });
  };

  return (
    <div className="hairline-t first:border-t-0">
      <div className="flex items-center gap-3 px-4 py-3">
        <button onClick={toggle} aria-label="toggle run done">
          <CheckCircle done={run.done} />
        </button>
        <button className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left" onClick={() => setOpen(!open)}>
          <div className="min-w-0">
            <div className={`text-[0.95rem] ${run.done ? "text-ios-label3" : "text-white"}`}>
              <span className="font-medium">{run.day}</span>{" "}
              <span className="text-ios-label2">{fmtDate(run.date)}</span> · {run.type}
            </div>
            <div className="text-xs text-ios-label2">
              {run.targetMin} min · Zone 2 ({run.hrLow}–{run.hrHigh} bpm)
            </div>
            {run.whoop && (
              <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-ios-card2 px-2 py-0.5 text-[0.7rem]">
                <span className="font-semibold text-ios-teal">WHOOP</span>
                <span className="text-ios-label2">
                  {run.whoop.durationMin} min{run.whoop.avgHr != null && ` @ ${run.whoop.avgHr} bpm`}
                </span>
                {run.whoop.inZone != null && (
                  <span className={run.whoop.inZone ? "text-ios-green" : "text-ios-orange"}>
                    {run.whoop.inZone ? "✓ in zone" : "above zone"}
                  </span>
                )}
              </div>
            )}
            {(run.actualMin != null || run.avgHr != null) && !open && (
              <div className="text-xs text-ios-label3">
                Logged: {run.actualMin != null && `${run.actualMin} min`}
                {run.avgHr != null && ` @ ${run.avgHr} bpm`}
                {run.notes && ` · ${run.notes}`}
              </div>
            )}
          </div>
          <svg
            width="14"
            height="14"
            viewBox="0 0 14 14"
            className={`shrink-0 text-ios-label3 transition-transform duration-200 ${open ? "rotate-90" : ""}`}
          >
            <path d="M5 3l4 4-4 4" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      {open && (
        <div className="flex flex-wrap items-end gap-3 px-4 pb-4 pl-[3.4rem]">
          <Field
            label="Actual min"
            value={run.actualMin?.toString() ?? ""}
            placeholder={`${run.targetMin}`}
            width="w-20"
            onCommit={(v) => commit({ actualMin: v ? Number(v) : null })}
          />
          <Field
            label="Avg HR"
            value={run.avgHr?.toString() ?? ""}
            placeholder="bpm"
            width="w-20"
            onCommit={(v) => commit({ avgHr: v ? Number(v) : null })}
          />
          <Field label="Notes" value={run.notes ?? ""} placeholder="optional" width="w-40" onCommit={(v) => commit({ notes: v || null })} />
          {run.whoop && (
            <button
              onClick={useWhoop}
              className="rounded-xl bg-ios-blue px-3 py-2 text-[0.8rem] font-semibold text-white transition active:scale-95"
            >
              Use WHOOP data
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const DAY_ORDER = ["MON", "TUE", "WED", "THU", "FRI"];

export default function TrainingView({
  initial,
  zones,
  rules,
}: {
  initial: TrainingWeek;
  zones: { zone: number; low: number; high: number; use: string }[];
  rules: string[];
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [week, setWeek] = useState(initial);
  const [showRules, setShowRules] = useState(false);

  const patchLift = (id: number, patch: Partial<LiftRow>) =>
    setWeek((w) => ({ ...w, lifts: w.lifts.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));
  const patchRun = (planId: number, patch: Partial<RunRow>) =>
    setWeek((w) => ({ ...w, runs: w.runs.map((r) => (r.planId === planId ? { ...r, ...patch } : r)) }));

  const doneCount = week.lifts.filter((l) => l.done).length;
  const runsDone = week.runs.filter((r) => r.done).length;
  const byDay = useMemo(() => {
    const m = new Map<string, LiftRow[]>();
    for (const l of week.lifts) {
      if (!m.has(l.day)) m.set(l.day, []);
      m.get(l.day)!.push(l);
    }
    return m;
  }, [week.lifts]);

  const navWeek = (delta: number) => {
    const d = new Date(week.weekStart + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() + delta * 7);
    const ws = d.toISOString().slice(0, 10);
    startTransition(() => router.push(`/training?week=${ws}`));
  };

  return (
    <main className="mx-auto max-w-3xl px-4 pb-28 pt-6 sm:px-6">
      {/* Header */}
      <header className="mb-5">
        <h1 className="large-title">Training</h1>
        <div className="mt-1 flex items-center gap-3 text-sm text-ios-label2">
          <button onClick={() => navWeek(-1)} className="rounded-lg px-1.5 py-0.5 text-ios-blue active:opacity-60" aria-label="previous week">
            ‹
          </button>
          <span>
            Week of {fmtDate(week.weekStart)} · Run cycle <span className="text-white">{week.weekNum}/4</span>
          </span>
          <button onClick={() => navWeek(1)} className="rounded-lg px-1.5 py-0.5 text-ios-blue active:opacity-60" aria-label="next week">
            ›
          </button>
        </div>
      </header>

      {/* Progress */}
      <section className="card mb-4 flex items-center gap-5 p-5">
        <Ring value={doneCount / Math.max(week.lifts.length, 1)} color="#30D158" size={86} stroke={9}>
          <span className="text-lg font-bold">{doneCount}</span>
          <span className="text-[0.6rem] text-ios-label2">of {week.lifts.length}</span>
        </Ring>
        <div className="flex-1">
          <div className="text-[1.05rem] font-semibold">Lifts this week</div>
          <p className="text-sm text-ios-label2">
            {doneCount === week.lifts.length
              ? "All done — beat them next week. 💪"
              : `${week.lifts.length - doneCount} to go. Last set of each → true failure.`}
          </p>
        </div>
        <Ring value={runsDone / Math.max(week.runs.length, 1)} color="#64D2FF" size={86} stroke={9}>
          <span className="text-lg font-bold">{runsDone}</span>
          <span className="text-[0.6rem] text-ios-label2">of {week.runs.length} runs</span>
        </Ring>
      </section>

      {/* Runs */}
      <section className="card mb-4 overflow-hidden">
        <div className="px-4 pb-1 pt-4">
          <h2 className="text-[1.05rem] font-semibold">Runs · Zone 2 base</h2>
          <p className="text-xs text-ios-label2">Talk test rules: full sentences = right pace.</p>
        </div>
        <div className="mt-2">
          {week.runs.map((r) => (
            <RunRowView key={r.planId} run={r} weekStart={week.weekStart} onPatch={patchRun} />
          ))}
        </div>
      </section>

      {/* Lifting days */}
      {DAY_ORDER.map((day) => {
        const lifts = byDay.get(day);
        if (!lifts?.length) return null;
        const first = lifts[0];
        const dayDone = lifts.filter((l) => l.done).length;
        return (
          <section key={day} className="card mb-4 overflow-hidden">
            <div className="flex items-baseline justify-between px-4 pb-1 pt-4">
              <div>
                <h2 className="text-[1.05rem] font-semibold">
                  <span className="mr-2 text-ios-label2">{day}</span>
                  {first.dayTitle}
                </h2>
                <p className="text-xs text-ios-label2">
                  {first.daySubtitle}
                  {first.dayNote && <span className="ml-1.5 text-ios-teal">{first.dayNote}</span>}
                </p>
              </div>
              <span className={`text-xs font-medium ${dayDone === lifts.length ? "text-ios-green" : "text-ios-label3"}`}>
                {dayDone}/{lifts.length}
              </span>
            </div>
            <div className="mt-2">
              {lifts.map((l) => (
                <LiftRowView key={l.id} lift={l} weekStart={week.weekStart} onPatch={patchLift} />
              ))}
            </div>
          </section>
        );
      })}

      {/* Weekend */}
      <section className="card mb-4 px-4 py-3.5 text-sm text-ios-label2">
        <span className="font-semibold text-white">SAT</span> — Long easy run
        <span className="mx-2 text-ios-label3">|</span>
        <span className="font-semibold text-white">SUN</span> — Rest
      </section>

      {/* Reference */}
      <section className="card overflow-hidden">
        <div className="px-4 pb-2 pt-4">
          <h2 className="text-[1.05rem] font-semibold">Heart-rate zones</h2>
          <p className="text-xs text-ios-label2">WHOOP HR reserve · RHR 53 · Max 201</p>
        </div>
        <div className="px-4 pb-3">
          {zones.map((z) => (
            <div key={z.zone} className="hairline-t flex items-center justify-between py-2 text-sm first:border-t-0">
              <span className={`font-medium ${z.zone === 2 ? "text-ios-green" : "text-white"}`}>Zone {z.zone}</span>
              <span className="text-ios-label2">
                {z.low}–{z.high} bpm
              </span>
              <span className={`w-[45%] text-right text-xs ${z.zone === 2 ? "text-ios-green" : "text-ios-label3"}`}>{z.use}</span>
            </div>
          ))}
        </div>
        <button
          onClick={() => setShowRules(!showRules)}
          className="hairline-t flex w-full items-center justify-between px-4 py-3 text-sm font-medium text-ios-blue active:opacity-60"
        >
          Key rules
          <svg width="14" height="14" viewBox="0 0 14 14" className={`transition-transform duration-200 ${showRules ? "rotate-90" : ""}`}>
            <path d="M5 3l4 4-4 4" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {showRules && (
          <ul className="space-y-2 px-4 pb-4 text-[0.85rem] text-ios-label2">
            {rules.map((r, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-ios-label3">•</span>
                {r}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
