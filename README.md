# Forge Finance

A local-first personal + business finance dashboard built with React, TypeScript, Vite, Tailwind CSS, Recharts and Lucide icons.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:5173

The app starts with clearly labelled **demo data**. Remove it from the dashboard banner or from Settings → Clear demo data. Everything is saved in your browser's local storage.

## Features

- Dashboard with date filters (today, week, month, last month, year, custom range, all time), live totals and four charts
- Transaction CRUD with search, filters, sorting, validation and CSV export
- Separate Income and Expense ledgers
- Business (Forge Media) and Personal workspaces that can be combined on dashboard/reports
- Category management with icons, colours, scope and type
- Account management with opening balances and transfers that never count as income/expense
- Monthly budgets with category, business/personal targets, progress, alerts and budget vs actual chart
- Recurring transactions (daily/weekly/monthly/yearly) with pause and post-now actions
- Reports with nine charts, date filtering and CSV export
- Settings for currency, workspace name, JSON backup/import, demo data controls and optional Supabase auth

## Install as a mobile app (PWA)

Forge Finance is an installable Progressive Web App with offline support, a mobile bottom navigation bar and a floating Quick Add button.

- **Android / Chrome:** open the app and tap **Install app** in the header (or browser menu → Install app / Add to Home screen).
- **iPhone / iPad:** open in Safari → Share → **Add to Home Screen**.
- **Desktop Chrome/Edge:** use the install icon in the address bar or the **Install app** button in Settings.

Installation requires `https://` or `localhost`. To use it on a physical phone, deploy the `dist` folder to any HTTPS host (Vercel, Netlify, Cloudflare Pages) or serve it through an HTTPS tunnel. Opening the LAN address `http://192.168.x.x:5173` on a phone works for browsing but browsers will not offer installation because it is not a secure context.

`npm run build` generates the service worker and manifest. Mobile layout can be tested with `npm run test:mobile` while the dev server is running.

## Optional Supabase setup

1. Copy `.env.example` to `.env.local` and add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
2. Run `supabase/schema.sql` in the Supabase SQL editor (tables, foreign keys, indexes and RLS policies).
3. Restart the dev server and sign in from Settings → Cloud sync.

No secret keys are bundled in the app. The anon key is safe for client use when RLS is enabled. Storage is behind the `DataRepository` interface in `src/lib/repository.ts`, so pages and state logic do not change between local and cloud modes.

## Scripts

- `npm run dev` — development server
- `npm run build` — type-check and production build
- `npm run preview` — preview production build
- `npm run test:smoke` — headless Chrome smoke test of the main interactions (requires the dev server running)
- `npm run test:mobile` — mobile viewport test for bottom navigation, FAB, drawer and PWA metadata

Test results: 11/11 desktop checks and 6/6 mobile checks passed, including CRUD, filtering, transfers, recurring posting, CSV export, persistence after reload, settings, PWA metadata and zero runtime console errors.
