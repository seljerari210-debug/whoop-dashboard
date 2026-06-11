// WHOOP API v2 client: OAuth token exchange/refresh + paginated data sync.
// Docs: https://developer.whoop.com/api/

import { eq, sql as dsql } from "drizzle-orm";
import { db, whoopTokens, cycles, recoveries, sleeps, workouts, syncState } from "@/lib/db";

const OAUTH_BASE = "https://api.prod.whoop.com/oauth/oauth2";
const API_BASE = "https://api.prod.whoop.com/developer/v2";

export const WHOOP_SCOPES = [
  "offline",
  "read:recovery",
  "read:cycles",
  "read:sleep",
  "read:workout",
  "read:profile",
  "read:body_measurement",
].join(" ");

export function authorizeUrl(state: string): string {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: process.env.WHOOP_CLIENT_ID!,
    redirect_uri: redirectUri(),
    scope: WHOOP_SCOPES,
    state,
  });
  return `${OAUTH_BASE}/auth?${params}`;
}

export function redirectUri(): string {
  return `${process.env.NEXT_PUBLIC_BASE_URL}/api/whoop/callback`;
}

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  scope?: string;
}

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch(`${OAUTH_BASE}/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.WHOOP_CLIENT_ID!,
      client_secret: process.env.WHOOP_CLIENT_SECRET!,
      ...body,
    }),
  });
  if (!res.ok) {
    throw new Error(`WHOOP token request failed (${res.status}): ${await res.text()}`);
  }
  return res.json();
}

export async function exchangeCode(code: string): Promise<void> {
  const tok = await tokenRequest({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri(),
  });
  await saveTokens(tok);
}

async function saveTokens(tok: TokenResponse): Promise<void> {
  const row = {
    id: 1,
    accessToken: tok.access_token,
    refreshToken: tok.refresh_token,
    // Refresh 5 minutes before actual expiry
    expiresAt: new Date(Date.now() + (tok.expires_in - 300) * 1000),
    scope: tok.scope ?? null,
    updatedAt: new Date(),
  };
  await db
    .insert(whoopTokens)
    .values(row)
    .onConflictDoUpdate({ target: whoopTokens.id, set: row });
}

export async function isConnected(): Promise<boolean> {
  const rows = await db.select({ id: whoopTokens.id }).from(whoopTokens).limit(1);
  return rows.length > 0;
}

async function getAccessToken(): Promise<string> {
  const rows = await db.select().from(whoopTokens).where(eq(whoopTokens.id, 1));
  const t = rows[0];
  if (!t) throw new Error("WHOOP not connected — open the dashboard and connect first.");
  if (t.expiresAt.getTime() > Date.now()) return t.accessToken;

  const tok = await tokenRequest({
    grant_type: "refresh_token",
    refresh_token: t.refreshToken,
    scope: "offline",
  });
  await saveTokens(tok);
  return tok.access_token;
}

async function apiGet(path: string, params: Record<string, string>): Promise<any> {
  const token = await getAccessToken();
  const url = `${API_BASE}${path}?${new URLSearchParams(params)}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 429) {
    // Rate limited: wait for the advised period once, then retry.
    const retryAfter = Number(res.headers.get("Retry-After") ?? "10");
    await new Promise((r) => setTimeout(r, Math.min(retryAfter, 30) * 1000));
    const retry = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!retry.ok) throw new Error(`WHOOP API ${path} failed after retry (${retry.status})`);
    return retry.json();
  }
  if (!res.ok) throw new Error(`WHOOP API ${path} failed (${res.status}): ${await res.text()}`);
  return res.json();
}

// Iterate every record of a collection endpoint between start and now.
async function* paginate(path: string, startISO: string): AsyncGenerator<any> {
  let nextToken: string | undefined;
  do {
    const params: Record<string, string> = { limit: "25", start: startISO };
    if (nextToken) params.nextToken = nextToken;
    const page = await apiGet(path, params);
    for (const rec of page.records ?? []) yield rec;
    nextToken = page.next_token ?? undefined;
  } while (nextToken);
}

const num = (v: unknown): number | null => (typeof v === "number" ? v : null);

export interface SyncResult {
  cycles: number;
  recoveries: number;
  sleeps: number;
  workouts: number;
}

// Pull everything updated since the last sync (or `backfillDays` on first run)
// and upsert into Postgres.
export async function syncAll(backfillDays = 180): Promise<SyncResult> {
  const stateRows = await db.select().from(syncState).where(eq(syncState.id, 1));
  const lastSync = stateRows[0]?.lastSyncedAt ?? null;
  // Overlap the window by a day so late-arriving score updates are re-fetched.
  const start = lastSync
    ? new Date(lastSync.getTime() - 24 * 3600 * 1000)
    : new Date(Date.now() - backfillDays * 24 * 3600 * 1000);
  const startISO = start.toISOString();
  const result: SyncResult = { cycles: 0, recoveries: 0, sleeps: 0, workouts: 0 };

  try {
    for await (const c of paginate("/cycle", startISO)) {
      const row = {
        id: c.id,
        start: c.start,
        end: c.end ?? null,
        timezoneOffset: c.timezone_offset ?? null,
        scoreState: c.score_state ?? null,
        strain: num(c.score?.strain),
        kilojoule: num(c.score?.kilojoule),
        avgHeartRate: num(c.score?.average_heart_rate),
        maxHeartRate: num(c.score?.max_heart_rate),
        raw: c,
        updatedAt: c.updated_at ?? null,
      };
      await db.insert(cycles).values(row).onConflictDoUpdate({ target: cycles.id, set: row });
      result.cycles++;
    }

    for await (const r of paginate("/recovery", startISO)) {
      const row = {
        cycleId: r.cycle_id,
        sleepId: r.sleep_id ?? null,
        scoreState: r.score_state ?? null,
        userCalibrating: r.score?.user_calibrating ?? null,
        recoveryScore: num(r.score?.recovery_score),
        restingHeartRate: num(r.score?.resting_heart_rate),
        hrvRmssdMilli: num(r.score?.hrv_rmssd_milli),
        spo2Percentage: num(r.score?.spo2_percentage),
        skinTempCelsius: num(r.score?.skin_temp_celsius),
        createdAt: r.created_at ?? null,
        updatedAt: r.updated_at ?? null,
        raw: r,
      };
      await db
        .insert(recoveries)
        .values(row)
        .onConflictDoUpdate({ target: recoveries.cycleId, set: row });
      result.recoveries++;
    }

    for await (const s of paginate("/activity/sleep", startISO)) {
      const stage = s.score?.stage_summary;
      const need = s.score?.sleep_needed;
      const totalNeed = need
        ? (need.baseline_milli ?? 0) +
          (need.need_from_sleep_debt_milli ?? 0) +
          (need.need_from_recent_strain_milli ?? 0) +
          (need.need_from_recent_nap_milli ?? 0)
        : null;
      const row = {
        id: String(s.id),
        start: s.start,
        end: s.end,
        timezoneOffset: s.timezone_offset ?? null,
        nap: s.nap ?? null,
        scoreState: s.score_state ?? null,
        performancePct: num(s.score?.sleep_performance_percentage),
        consistencyPct: num(s.score?.sleep_consistency_percentage),
        efficiencyPct: num(s.score?.sleep_efficiency_percentage),
        respiratoryRate: num(s.score?.respiratory_rate),
        totalInBedMilli: num(stage?.total_in_bed_time_milli),
        totalAwakeMilli: num(stage?.total_awake_time_milli),
        totalLightMilli: num(stage?.total_light_sleep_time_milli),
        totalSwsMilli: num(stage?.total_slow_wave_sleep_time_milli),
        totalRemMilli: num(stage?.total_rem_sleep_time_milli),
        sleepNeededMilli: totalNeed,
        disturbanceCount: num(stage?.disturbance_count),
        raw: s,
        updatedAt: s.updated_at ?? null,
      };
      await db.insert(sleeps).values(row).onConflictDoUpdate({ target: sleeps.id, set: row });
      result.sleeps++;
    }

    for await (const w of paginate("/activity/workout", startISO)) {
      const row = {
        id: String(w.id),
        start: w.start,
        end: w.end,
        timezoneOffset: w.timezone_offset ?? null,
        sportName: w.sport_name ?? null,
        scoreState: w.score_state ?? null,
        strain: num(w.score?.strain),
        avgHeartRate: num(w.score?.average_heart_rate),
        maxHeartRate: num(w.score?.max_heart_rate),
        kilojoule: num(w.score?.kilojoule),
        distanceMeter: num(w.score?.distance_meter),
        altitudeGainMeter: num(w.score?.altitude_gain_meter),
        zoneDurations: w.score?.zone_durations ?? null,
        raw: w,
        updatedAt: w.updated_at ?? null,
      };
      await db.insert(workouts).values(row).onConflictDoUpdate({ target: workouts.id, set: row });
      result.workouts++;
    }

    await db
      .insert(syncState)
      .values({ id: 1, lastSyncedAt: new Date(), lastError: null })
      .onConflictDoUpdate({
        target: syncState.id,
        set: { lastSyncedAt: new Date(), lastError: null },
      });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await db
      .insert(syncState)
      .values({ id: 1, lastError: message })
      .onConflictDoUpdate({ target: syncState.id, set: { lastError: message } });
    throw err;
  }

  return result;
}

export async function lastSyncedAt(): Promise<Date | null> {
  const rows = await db.select().from(syncState).where(eq(syncState.id, 1));
  return rows[0]?.lastSyncedAt ?? null;
}
