import { NextRequest, NextResponse } from "next/server";
import { isValidSession, SESSION_COOKIE } from "@/lib/auth";

export default async function proxy(req: NextRequest) {
  const ok = await isValidSession(req.cookies.get(SESSION_COOKIE)?.value);
  if (ok) return NextResponse.next();

  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const loginUrl = new URL("/login", req.url);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  // Everything is protected except: login page + login API, the sync endpoint
  // (does its own auth so Vercel Cron can call it), and static assets.
  matcher: [
    "/((?!login|api/auth/login|api/sync|_next/static|_next/image|favicon.ico|manifest.webmanifest|icon).*)",
  ],
};
