# Setup for Beginners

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
1. Sign up a student (e.g. `student@demo.test`) → login → confirm profile exists.
2. Sign up an organizer (e.g. `organizer@demo.test`).
3. In SQL Editor, promote organizer + create an admin:
```sql
update public.profiles set role = 'organizer' where email = 'organizer@demo.test';
-- for admin: update public.profiles set role = 'admin' where email = 'admin@demo.test';
```
(First admin must be promoted via SQL — the app only allows admins to grant roles afterwards.)

## 5. Seed demo events
Sign up `organizer@demo.test` in the app first, then open `supabase/seed.sql`, run it in the SQL Editor. It looks the organizer up by email (no UUID editing), promotes them to organizer, and inserts 5 demo events with relative dates so they never expire. Re-running it is safe.

## 6. Deploy on Vercel
1. Push to GitHub. Import repo in Vercel.
2. Add env vars `VITE_SUPABASE_URL` + `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. Deploy. Open the live URL and verify login + registration.

## 7. Verify
Run through [TESTING.md](TESTING.md) checklist, then record the demo video using [DEMO_SCRIPT.md](DEMO_SCRIPT.md).
