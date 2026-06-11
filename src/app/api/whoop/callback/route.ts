import { NextRequest, NextResponse } from "next/server";
import { exchangeCode } from "@/lib/whoop";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const expectedState = req.cookies.get("whoop_oauth_state")?.value;

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(new URL("/?connect_error=state", req.url));
  }

  try {
    await exchangeCode(code);
  } catch (err) {
    console.error("WHOOP token exchange failed:", err);
    return NextResponse.redirect(new URL("/?connect_error=token", req.url));
  }

  const res = NextResponse.redirect(new URL("/?connected=1", req.url));
  res.cookies.delete("whoop_oauth_state");
  return res;
}
