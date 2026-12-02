# Forge Finance

A private ledger for freelance client work. Track bills sent, payments received, business and personal spending, accounts, budgets and recurring entries without losing the underlying transaction history.

## Run locally

Requires Node.js 22 or newer.

```bash
npm ci
npm run dev
```

Open <http://localhost:5173>. Without Supabase credentials the app uses local browser storage and starts with clearly marked demo data. Remove it from the dashboard or Settings. The cloud workspace starts empty so real statements and bills can be added deliberately.

## What it tracks

- **Overview:** cash on hand, payments received, amounts awaiting from clients, and net cash flow.
- **Client bills:** outstanding bills grouped by client, overdue tracking, payment recording, and CSV export.
- **Ledger:** income, expenses and transfers with search, filters, sorting, statement import, CSV export and private receipts.
- **Accounts:** opening balances, account transfers and business/personal scope.
- **Planning:** budgets and recurring entries.
- **Reports:** billed vs received, paid out, top clients and ranked expense categories.
- **Workspace controls:** currency, backup/restore, cloud sync, sign-out and password recovery.

A **business income** entry with payment method **Pending** appears as an outstanding client bill. **Record payment** clears the outstanding status. Pending income in either scope is excluded from received cash totals until recorded as received.

## Supabase setup

1. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the Supabase publishable/anon key; never use a service-role key in the browser).
2. Apply the SQL files in `supabase/migrations/` in filename order, or use the Supabase CLI to apply the migrations.
3. Public sign-ups are off by default. For the one-time staging owner setup only, set `VITE_ENABLE_SIGNUP=true` in the staging build and temporarily enable sign-ups in that staging project's Supabase Auth settings. Create the account, then turn off Supabase sign-ups and set the flag back to `false`.
4. In Supabase Auth URL Configuration, allow the exact Vercel and Render origins that should receive password-reset links. The app returns recovery links to the current site origin.
5. For production, leave sign-ups disabled and create the invited user in the Supabase dashboard.
6. The app uses user-scoped RLS; receipts are stored in a private bucket.

The published key is intended for browser use only because database and storage access are constrained by RLS. Keep `.env.local` out of Git.

## Vercel and Render deployments

The app is a static Vite build. The repository has configuration for both hosts:

- `vercel.json` — build output and browser security/cache headers.
- `render.yaml` — a Render Static Site on the `staging` branch with the same headers and environment variables.

For the Vercel staging project, import this GitHub repo, use the `staging` branch as its production branch, and set build command `npm run build` with output directory `dist`. For Render, create the Blueprint from `render.yaml` or a Static Site using the same branch and commands.

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the staging Supabase project in each staging host. Temporarily set `VITE_ENABLE_SIGNUP=true` only while creating the staging owner account; then disable sign-ups in staging Supabase and set the flag to `false` in both hosts. Do not connect a production Supabase project until staging has passed the security scan. Production hosting should use separate projects configured from `main` after approval.

`.github/workflows/quality.yml` runs typechecking, a production build, and desktop/mobile browser smoke tests on pushes and pull requests.

## PWA

The app is installable on Android, iOS and desktop browsers over HTTPS. The production build generates the service worker and web app manifest.

## Checks

```bash
npm run typecheck
npm run build
npm run test:smoke   # requires the dev server on port 5173
npm run test:mobile  # requires the dev server on port 5173
```
