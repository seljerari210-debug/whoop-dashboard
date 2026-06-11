// Session auth for a single-user app. The session cookie holds an HMAC of a
// fixed message keyed by SESSION_SECRET — possession of a valid signature
// proves the password was entered. Uses Web Crypto so it runs in both the
// edge middleware and Node route handlers.

export const SESSION_COOKIE = "wd_session";
const SESSION_MESSAGE = "whoop-dashboard-session-v1";

async function hmacHex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function sessionToken(): Promise<string> {
  return hmacHex(process.env.SESSION_SECRET!, SESSION_MESSAGE);
}

export async function isValidSession(cookieValue: string | undefined): Promise<boolean> {
  if (!cookieValue) return false;
  const expected = await sessionToken();
  if (cookieValue.length !== expected.length) return false;
  // Constant-time comparison
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= cookieValue.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}

export function isCorrectPassword(input: string): boolean {
  const expected = process.env.APP_PASSWORD ?? "";
  if (expected === "" || input.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= input.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}
