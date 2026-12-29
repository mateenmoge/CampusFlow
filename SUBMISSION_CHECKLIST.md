# CampusFlow — submission checklist

Status as of the last verification run. `[x]` = done and verified, `[ ]` = outstanding.

## 1. Done and verified

- [x] Frontend complete and redesigned: 27 routes, 3 role experiences (student / organizer / admin),
      design-token system, reusable UI kit, sidebar/topbar app shell + public marketing shell,
      responsive at 1440/1280/768/390/360 with no horizontal overflow (audited)
- [x] Postgres schema, RLS on all 6 tables, triggers, seat-count view
- [x] RPCs: `register_for_event`, `cancel_event_registration`, `check_in_registration`,
      `publish_announcement`, `mark_no_show`, `admin_set_role`, `event_seat_counts_for`,
      `get_event_participants`
- [ ] Verify target-project migration status and apply migrations `001_initial.sql` through
      `005_rpc_privilege_hardening.sql` as appropriate; this audit did not check or change remote state
- [x] Seed: 5 demo events, idempotent, relative dates
- [x] Demo accounts (student / student2 / student3 / organizer / admin)
- [x] `npm run test` → 68 passing (37 database, 31 frontend; locally verified)
- [x] `npm run verify:live` → historical 15/15 before migration 004; not rerun in this audit
- [x] `npm run verify:realtime` → historical pass before migration 004; not rerun in this audit
- [x] `npm run verify:ui` → historical 17/17 before migration 004; not rerun in this audit (register → QR ticket →
      check-in → reuse rejected → cancel with confirmation → admin/role guards)
- [x] `npm run build` → strict typecheck + production bundle
- [x] `npm run screenshots` → 26 screenshots currently present; prior responsive overflow audit passed
- [x] Docs: README, ARCHITECTURE (+ SVG diagram), DEMO_SCRIPT, TESTING, TEAM_TASKS, SETUP_FOR_BEGINNERS
- [x] Secrets hygiene: publishable key only in the client, `.env` and `.secrets/` gitignored
- [x] Git history: 11 reasoned commits

## 2. Outstanding — needs your account (I cannot do these)

- [ ] **Rotate the database password** (~2 min)
      Dashboard → Project Settings → Database → Reset database password → paste the value from
      `.secrets/db-password.txt`. Then `bash scripts/check-db-connection.sh` must print both ports OK.
      *Currently outstanding: the placeholder string from project creation is still active.*

- [ ] **Push to GitHub** (~3 min) — the repo has no remote yet.

      ```bash
      cd campusflow
      git remote add origin https://github.com/<you>/campusflow.git
      git branch -M main
      git push -u origin main
      ```

      Note: `.env` and `.secrets/` are gitignored — confirm with `git ls-files | grep -E '\.env|secrets'`
      (should print nothing).

- [ ] **Deploy on Vercel** (~5 min)
      1. Import the GitHub repo, framework preset **Vite**.
      2. Env vars: `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (publishable only).
      3. Deploy, then send me the domain — I'll set Supabase **Site URL** and redirect allow-list,
         then re-run `verify:live` against the deployed URL.
      4. Smoke test on the live URL: log in as `organizer@demo.test`, create an event, register as a student.

- [ ] **Demo video** (2–5 min) — follow `DEMO_SCRIPT.md`; the seeded "Robotics Innovation Challenge"
      (capacity 2, already full) is set up for the waitlist + auto-promotion beat.
- [ ] **Demo accounts** — disable all public demo accounts or securely rotate their credentials
      before production; this audit did not alter account passwords or MFA settings.

- [ ] **Team names + contributions** in `TEAM_TASKS.md` — replace the A/B/C/D placeholders with real
      people. I won't invent contributors.

- [ ] **Hackathon portal submission** — repo link, live URL, video link, deck if required.

## 3. Optional polish (not required for a working submission)

- [x] Mobile viewport screenshots (390px / 360px / 768px tablet — `22`–`25`)
- [x] Password reset flow (`/forgot-password` → `/reset-password`)
- [x] Two-factor login (TOTP, verified with real codes)
- [x] Toasts, uniform login errors, retry with backoff, `/healthz`, load test
- [ ] Real-device QR camera scan (desktop browser verified; camera path needs a phone)
- [ ] Email notifications (in-app only today — documented limitation)
- [ ] Auto-complete past events (`events.status = 'completed'` is currently a manual action)
- [ ] CI workflow running `npm run test` on push
- [ ] Dark mode (deliberately skipped: a half-tuned dark theme is worse than none)

## 4. Known limitations to state honestly in the demo

- Notifications are in-app only — no email/SMS/push provider configured
- No payments, no multi-college tenancy
- True parallel lock contention is verified over HTTP via `verify:live`, not in the PGlite unit suite
- First admin must be promoted by SQL — by design, roles are never self-assigned
