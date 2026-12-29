# Setup for Beginners

> This repository includes Supabase migrations and a seed. The current remote migration status
> and demo-account status have not been verified here. Follow the sequence below for a fresh
> project; verify existing project state in Supabase before applying anything.

## 1. Create Supabase project
1. Go to supabase.com → New project → name it `campusflow`.
2. Wait for provisioning. Apply all migrations in order as described in section 6.

## 2. Get keys
Dashboard → **Settings → API** → copy Project URL and the **publishable (anon) key**.

## 3. Run the app locally
```bash
npm install
cp .env.example .env   # paste your URL + publishable key
npm run dev
```

## 4. Create demo accounts
Sign up in the app (or via the signup endpoint), then confirm each got a `profiles` row with role `student`.
Create any demo accounts only in a non-production project and provision credentials privately.
Before production, disable all public demo accounts or securely rotate their credentials.

The **first** admin must be promoted with SQL, because the app only lets existing admins grant roles:
```sql
update public.profiles set role = 'organizer' where email = 'organizer@demo.test';
update public.profiles set role = 'admin'     where email = 'admin@demo.test';
```
After that, use **Admin → Users** in the app.

If email confirmation is enabled, new signups cannot log in until their address is confirmed.
Check the target project's setting under **Authentication → Providers → Email**; its current
remote value has not been verified. For a disposable demo project only, you may disable
**Confirm email** if you do not want to configure email delivery.

## 5. Read-only authorization preflight
Before considering migration 004, inspect the target project's current policies and function
privileges:

1. Open the intended Supabase project's **Dashboard → SQL Editor**.
2. Open `supabase/audits/004_policy_preflight.sql` from this repository, paste its contents into
   a new SQL Editor query, and run it. The script contains only `SELECT` statements; it does not
   apply migrations or modify project state.
3. Review every listed policy for `profiles`, `events`, `event_registrations`, and
   `event_announcements`, including permissive/restrictive mode, role list, command, `USING`,
   and `WITH CHECK`. Additional permissive policies survive alongside migration 004 and can
   broaden access because PostgreSQL combines permissive policies with OR.
4. Confirm `anon_can_execute` is false and `authenticated_can_execute` is true for
   `get_event_participants(uuid)`. Review its owner and settings; it should be a trusted owner,
   `SECURITY DEFINER`, and use the empty `search_path` setting.
5. If unexpected policies exist, anonymous execution is enabled, or the function ownership or
   settings differ, stop and resolve that difference before applying migration 004.

This audit is manual and read-only. It does not contact a project automatically, and no remote
policy or privilege result is asserted by this repository.

## 6. Migrations
Run every migration in `supabase/migrations/` in filename order in the SQL Editor:

1. `001_initial.sql` — schema, RLS, core RPCs and policies.
2. `002_seat_counts.sql` — public seat availability.
3. `003_realtime.sql` — adds the notifications table to the Supabase Realtime publication.
4. `004_authorization_privacy.sql` — tightens event-role authorization and profile privacy.
5. `005_rpc_privilege_hardening.sql` — revokes anonymous execution on authenticated-only RPCs.

Check Supabase migration history before applying; this guide does not imply that any migration is
already applied remotely. Apply and validate migrations 004 and 005 on a disposable project after
the preflight, in filename order. Do not apply them to production until the preflight and
non-production validation pass. The current preflight does not inspect table-level grants or
TRUNCATE privileges; those production ACL findings require separate remediation and verification.

## 7. Seed demo events
Sign up `organizer@demo.test` in the app first, then open `supabase/seed.sql`, run it in the SQL Editor. It looks the organizer up by email (no UUID editing), promotes them to organizer, and inserts 5 demo events with relative dates so they never expire. Re-running it is safe.

## 8. Deploy on Vercel
1. Push to GitHub. Import the repo in Vercel (framework: Vite).
2. Add env vars `VITE_SUPABASE_URL` + `VITE_SUPABASE_PUBLISHABLE_KEY` (the publishable key, never the secret key).
3. Deploy. `vercel.json` already rewrites SPA routes to `index.html`.
4. In Supabase → Authentication → URL Configuration, set Site URL to the Vercel domain and add it to the redirect list.

## 9. Verify
Use only a disposable, non-production Supabase project. The live verification scripts create
and delete test data; some also change test-account passwords or roles. Supply `DEMO_PASSWORD`
privately in your local environment. Do not commit it.

```bash
npm run test
npm run verify:live  # needs SUPABASE_URL, SUPABASE_KEY and DEMO_PASSWORD
```
Then walk the [TESTING.md](TESTING.md) checklist and record the demo video using [DEMO_SCRIPT.md](DEMO_SCRIPT.md).

## Rotating the database password

The SQL connector and `psql` connect as the `postgres` role, which on Supabase is **not** a
superuser — so `ALTER ROLE postgres WITH PASSWORD ...` fails with
`permission denied to alter role`. The password can only be changed from the dashboard:

1. Supabase Dashboard → **Project Settings → Database → Reset database password**.
2. Paste the 32-character value stored in `.secrets/db-password.txt` (gitignored, not committed).
3. Verify from this repo:

```bash
bash scripts/check-db-connection.sh
```

It tests both pooler ports (session 5432 and transaction 6543) and exits non-zero until the new
password is the active one.

**Why it matters:** the project ref is public (it ships in the frontend bundle), so the pooler
endpoint is known to anyone. A guessable password is therefore the only thing protecting direct
database access. The web app itself never uses this password — it goes through the publishable key,
JWT auth and RLS — so rotation does not break the running app.

**Never** put the database password, the `service_role` key, or any `sb_secret_...` key in the
frontend or in `.env`.
