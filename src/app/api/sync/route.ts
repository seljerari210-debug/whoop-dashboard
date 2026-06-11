import { NextRequest, NextResponse } from "next/server";
import { isValidSession, SESSION_COOKIE } from "@/lib/auth";
import { isConnected, lastSyncedAt, syncAll } from "@/lib/whoop";

export const maxDuration = 300; // initial backfill pages through months of data

// Excluded from the auth middleware so Vercel Cron can reach it; auth happens
// here instead: a valid browser session OR the Vercel cron secret.
async function isAuthorized(req: NextRequest): Promise<boolean> {
  if (await isValidSession(req.cookies.get(SESSION_COOKIE)?.value)) return true;
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && req.headers.get("authorization") === `Bearer ${cronSecret}`) return true;
  return false;
}

export async function GET(req: NextRequest) {
  if (!(await isAuthorized(req))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!(await isConnected())) {
    return NextResponse.json({ error: "whoop_not_connected" }, { status: 409 });
  }

  // ?ifStale=1 → skip if synced within the last 30 minutes (dashboard-load path)
  if (req.nextUrl.searchParams.get("ifStale")) {
    const last = await lastSyncedAt();
    if (last && Date.now() - last.getTime() < 30 * 60 * 1000) {
      return NextResponse.json({ skipped: true, lastSyncedAt: last });
    }
  }

  try {
    const result = await syncAll();
    return NextResponse.json({ ok: true, synced: result });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
