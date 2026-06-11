import { NextRequest, NextResponse } from "next/server";
import { authorizeUrl } from "@/lib/whoop";

export async function GET(req: NextRequest) {
  // Random state, echoed back by WHOOP and checked in the callback (CSRF guard).
  const state = crypto.randomUUID();
  const res = NextResponse.redirect(authorizeUrl(state));
  res.cookies.set("whoop_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 600,
    path: "/",
  });
  return res;
}
