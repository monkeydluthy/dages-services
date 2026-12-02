# dages-services

Lead-capture funnel for Dage's Services, built to grow into a lead-pipeline dashboard for Joe without a rewrite.

## Stack

- Vite + React
- Tailwind CSS
- Supabase (`@supabase/supabase-js`)
- Netlify Functions
- React Router

React Router is pre-wired now so later `/dashboard` or `/admin` routes can attach without restructuring the app.

## Routes

- `/` — landing page
- `/thank-you` — post-submit confirmation

## Local setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local` (Project Settings → API in Supabase). Use the anon public key only. The service role key must never live in `src/` or any `VITE_` variable — it belongs in Netlify Functions env later.

## Build

```bash
npm run build
```

Netlify uses `dist` as the publish directory and `netlify/functions` for serverless functions.

## Internal traffic (GA4)

Our own visits are kept out of GA4. A device is flagged by one visit to any page with
`?internal=1` (remove with `?internal=0`), or by signing in at `/admin/login`. Flagged
visits send `traffic_type: internal`, which the property's Internal Traffic data filter
excludes. The flag lives in that browser's storage: a cleared browser, a new device or a
private window is unflagged until it visits with `?internal=1` again. Code:
`index.html` (the Google tag snippet) and `src/lib/internalTraffic.js`.
