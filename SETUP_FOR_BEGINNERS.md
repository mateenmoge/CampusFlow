# Setup for Beginners

> **Already done for this repo:** a Supabase project exists (`bwxvbvgqhrpjauxtafhm`, region ap-south-1),
> both migrations are applied, the seed is loaded, demo accounts exist and `.env` is filled locally.
> Steps 1–5 below are what was done and what to repeat for a fresh project. To just run the app:
> `npm install && npm run dev`, then log in with a demo account from the README.

## 1. Create Supabase project
1. Go to supabase.com → New project → name it `campusflow`.
2. Wait for provisioning. Open **SQL Editor** → paste the whole `supabase/migrations/001_initial.sql` → Run.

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
Existing demo accounts: `student@`, `student2@`, `student3@`, `organizer@`, `admin@demo.test` — password `CampusFlow@2026`.

The **first** admin must be promoted with SQL, because the app only lets existing admins grant roles:
```sql
update public.profiles set role = 'organizer' where email = 'organizer@demo.test';
update public.profiles set role = 'admin'     where email = 'admin@demo.test';
```
After that, use **Admin → Users** in the app.

If email confirmation is on, signups cannot log in until the address is confirmed. For a demo,
turn on **Authentication → Providers → Email → Confirm email = off** (this project already has it off).

## 5. Migrations
Run every file in `supabase/migrations/` in filename order in the SQL Editor:
`001_initial.sql` (schema, RLS, RPCs) then `002_seat_counts.sql` (public seat availability).

## 6. Seed demo events
Sign up `organizer@demo.test` in the app first, then open `supabase/seed.sql`, run it in the SQL Editor. It looks the organizer up by email (no UUID editing), promotes them to organizer, and inserts 5 demo events with relative dates so they never expire. Re-running it is safe.

## 7. Deploy on Vercel
1. Push to GitHub. Import the repo in Vercel (framework: Vite).
2. Add env vars `VITE_SUPABASE_URL` + `VITE_SUPABASE_PUBLISHABLE_KEY` (the publishable key, never the secret key).
3. Deploy. `vercel.json` already rewrites SPA routes to `index.html`.
4. In Supabase → Authentication → URL Configuration, set Site URL to the Vercel domain and add it to the redirect list.

## 8. Verify
```bash
npm run test         # 36 automated tests
npm run verify:live  # 15 live end-to-end checks (needs SUPABASE_URL + SUPABASE_KEY)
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
