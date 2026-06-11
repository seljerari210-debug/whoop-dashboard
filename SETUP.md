# WHOOP Dashboard — Account Setup Checklist

Work through these three accounts. Paste the values back to Claude and they'll go
into a local `.env.local` file (gitignored — never committed or exposed publicly).

---

## 1. WHOOP Developer App  →  get **Client ID** + **Client Secret**

1. Go to **https://developer-dashboard.whoop.com** and sign in with your normal
   WHOOP account (same login as the app).
2. Create a **Team** if prompted (any name, e.g. "Personal").
3. Click **Create App** (https://developer-dashboard.whoop.com/apps/create).
4. Fill in:
   - **App Name:** `My WHOOP Dashboard` (anything)
   - **Scopes:** check ALL of these:
     - `read:recovery`
     - `read:cycles`
     - `read:sleep`
     - `read:workout`
     - `read:profile`
     - `read:body_measurement`
     - `offline`  ← important, lets the app refresh data without re-login
   - **Redirect URIs:** add this one for now (we'll add the live URL after deploy):
     - `http://localhost:3000/api/whoop/callback`
   - **Webhook URL:** leave blank for now (added after deploy).
5. Click **Create**.
6. Open the app from the **Apps** list and copy:
   - **Client ID**  →  paste to Claude
   - **Client Secret**  →  paste to Claude  (keep this secret — server-side only)

---

## 2. Neon Postgres  →  get **DATABASE_URL** (free)

1. Go to **https://neon.tech** and sign up (GitHub or email — free tier is plenty).
2. Create a new **Project** (any name, pick the region closest to you).
3. On the project dashboard, find **Connection string** (looks like
   `postgresql://user:pass@ep-xxxx.region.aws.neon.tech/neondb?sslmode=require`).
4. Copy the **pooled** connection string  →  paste to Claude.

> Alternative: Vercel can provision Neon for you during deploy ("Storage" tab).
> If you'd rather do that, skip this step and tell Claude.

---

## 3. Vercel  →  for hosting (free)

1. Go to **https://vercel.com** and sign up — **use "Continue with GitHub"** if you
   have GitHub (makes deploys one-click). If you don't have GitHub, sign up at
   https://github.com first (free), then come back.
2. That's it for now — no project to create yet. Claude will deploy the code here
   later and you'll just click **Import / Deploy**.

---

## Values to send back to Claude

```
WHOOP_CLIENT_ID      = ...
WHOOP_CLIENT_SECRET  = ...
DATABASE_URL         = ...
```

Plus pick an **app password** (any phrase you'll remember) — Claude stores it as
`APP_PASSWORD` so only you can open the dashboard.

> Security: the Client Secret and DATABASE_URL stay in `.env.local` locally and in
> Vercel's encrypted Environment Variables in production. They are never put in code
> or git.
