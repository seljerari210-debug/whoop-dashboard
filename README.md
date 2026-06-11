# WHOOP Dashboard

Personal dashboard for WHOOP recovery, sleep, strain and workout data.
Next.js + Neon Postgres, deployed on Vercel, works on phone/tablet/laptop.

## How it works

- **WHOOP API v2** (OAuth) — connect once, tokens auto-refresh.
- **Sync** — hourly Vercel cron + on dashboard load (if stale >30 min) + manual button.
  First sync backfills ~6 months of history into Postgres.
- **Auth** — single app password (`APP_PASSWORD`); session cookie lasts 1 year per device.

## Local development

```bash
npm install
npm run db:push     # create tables (needs DATABASE_URL in .env.local)
npm run dev         # http://localhost:3000
```

## Environment variables

| Variable | What it is |
|---|---|
| `WHOOP_CLIENT_ID` / `WHOOP_CLIENT_SECRET` | From developer-dashboard.whoop.com |
| `DATABASE_URL` | Neon Postgres connection string |
| `APP_PASSWORD` | Password to open the dashboard |
| `SESSION_SECRET` | Random hex (32 bytes) for signing session cookies |
| `NEXT_PUBLIC_BASE_URL` | `http://localhost:3000` locally, `https://<app>.vercel.app` in prod |
| `CRON_SECRET` | Random string; lets Vercel Cron call `/api/sync` |

## Deploying

1. Push this repo to GitHub.
2. Import it in Vercel, add all env vars above (set `NEXT_PUBLIC_BASE_URL` to the prod URL).
3. Add the prod redirect URI in the WHOOP developer dashboard:
   `https://<app>.vercel.app/api/whoop/callback`
4. Open the app → enter password → Connect WHOOP.

On iPhone/iPad: open the URL in Safari → Share → **Add to Home Screen** for an app-like experience.
