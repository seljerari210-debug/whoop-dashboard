import { NextRequest, NextResponse } from "next/server";
import { getTrainingWeek, upsertLiftLog, upsertRunLog } from "@/lib/training";
import { mondayOf } from "@/lib/dates";

export async function GET(req: NextRequest) {
  const weekStart = req.nextUrl.searchParams.get("week") ?? undefined;
  const data = await getTrainingWeek(weekStart ?? undefined);
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const weekStart: string = body.weekStart ?? mondayOf(new Date());

  if (!/^\d{4}-\d{2}-\d{2}$/.test(weekStart)) {
    return NextResponse.json({ error: "bad weekStart" }, { status: 400 });
  }

  if (body.kind === "lift" && typeof body.id === "number") {
    await upsertLiftLog(weekStart, body.id, body.patch ?? {});
  } else if (body.kind === "run" && typeof body.id === "number") {
    await upsertRunLog(weekStart, body.id, body.patch ?? {});
  } else {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
