# CampusFlow Testing

## Automated — 54 passing tests (`npm run test`)

**`supabase/tests/rpc.test.ts` (27 tests)** — runs the *actual* `supabase/migrations/001_initial.sql` against PGlite (Postgres 17 compiled to WASM) with Supabase-compatible `auth.users` / `auth.uid()` shims, then calls the RPCs as the `authenticated` role so RLS really applies:

| Area | Verified behaviour |
|---|---|
| Schema | all 6 tables, all 4 RPC functions created |
| Role safety | signup trigger forces `student` even when metadata claims `organizer` |
| Registration | confirms with a `CF-…` ticket; duplicate rejected |
| Capacity | full event → `waitlisted` with position 1; occupied never exceeds capacity |
| Cancellation | atomic promotion of the oldest waitlisted student, new ticket, notification row |
| Promotion edge case | a waitlisted student cancelling promotes nobody |
| Attendance | check-in sets `attended` + timestamp; second scan rejected |
| Authorization | non-organizer cannot check in; non-admin cannot change roles |
| Time window | draft event rejected; past-deadline rejected |
| Audit | confirmed / waitlisted / cancelled / promoted / checked-in / role-change all logged |
| RLS | direct INSERT into `event_registrations` rejected; RLS enabled on every table |
| Announcements | organizer posts → announcement row + one notification per confirmed/waitlisted student, audited; students cannot post |
| No-show | organizer marks a confirmed registrant `no_show`; repeat attempt rejected; students cannot mark others |
| Seed | `seed.sql` applies, is idempotent, creates 5 published demo events, errors clearly if the organizer is missing |

**`src/lib/types.test.ts` (6)** — seat-count math (capacity minus confirmed, clamped at 0, missing counts) + `isUpcoming` past/next/boundary cases.
**`src/pages/pages.test.tsx` (3)** — jsdom render smoke tests: Landing, Login (email + password inputs), Explore.
**`src/lib/registrations.test.ts` (3)** — normalizes the PostgREST `events` embed onto `event`.
**`src/lib/retry.test.ts` (5)** — backoff retries transient failures, gives up after the limit, and never retries auth errors or zero-row results.
**`src/components/components.test.tsx` (10)** — ErrorBoundary renders children, shows a recoverable panel on a thrown error, prefers a custom fallback; NotFound + catch-all routing; ErrorState retry callback; skeleton is announced as `status`.

`npm run build` — TypeScript strict typecheck + production bundle, routes code-split into separate chunks.

## Live verification — 15/15 checks passed (`npm run verify:live`)

PGlite is single-connection, so real **parallel** contention is verified over HTTP against the live project instead. The script signs in the demo accounts, creates a throwaway capacity-2 event, fires three `register_for_event` calls simultaneously with `Promise.all`, and deletes the event afterwards.

| Check | Result |
|---|---|
| 3 parallel registrations for 2 seats | 2 confirmed / 1 waitlisted, no errors |
| Overbooking | impossible — capacity respected under real concurrency |
| Waitlisted ticket | none issued |
| Duplicate registration | rejected |
| RLS | a student sees only their own registration row |
| Cancellation | succeeds and promotes the waitlisted student with a ticket |
| Check-in | first scan succeeds, second scan rejected |
| Authorization | student cannot check in; student cannot self-promote (`role` unchanged); admin can change roles |
| Announcement | notifies active registrants |

### Auth flows (`npm run verify:auth`) — 5/5
Password-reset request returns a neutral 200 for unknown addresses (no enumeration); login failures are indistinguishable; `updateUser` accepts a new password (the mechanic `/reset-password` uses); demo credentials restored afterwards.
**Known trap:** reset for `@demo.test` returns `email_address_invalid` — Supabase rejects the reserved `.test` domain, so this flow cannot be demoed with the demo accounts.

### Two-factor (`npm run verify:2fa`) — 6/6
Real TOTP codes generated from the enrolled secret (RFC 6238 via `node:crypto`): enrol → wrong code rejected (422) → valid code accepted → session `aal2` → password-only login stays `aal1` → factor removed.

### Load / concurrency (`npm run load:test`)
15 rounds × 3 simultaneous users against capacity 2: every round exactly 2 confirmed + 1 waitlisted,
p95 **408 ms** (max 465 ms) over 45 requests, zero overbooks.

### Realtime (`npm run verify:realtime`)
A real browser opens the promoted student's notifications page, then the confirmed seat is cancelled over the API. The promotion notification must render **without a reload**.
Verified: **PASS** (screenshot `docs/screenshots/26-realtime-promotion.png`). The throwaway event the
script creates is now deleted in a cleanup step, so the demo data stays at the 5 seed events.

Run it yourself:

```bash
SUPABASE_URL=https://<ref>.supabase.co SUPABASE_KEY=sb_publishable_... npm run verify:live
```

### Outage behaviour (manual)
| Scenario | Expected |
|---|---|
| Disconnect the network, load Explore | Error card with **Try again** (not "no events") |
| Block `*.supabase.co` in devtools, load an event | Error card, nav still usable |
| Visit `/garbage-path` | 404 page with links home |
| Throttle to Slow 3G | Skeleton cards, no layout jump when data lands |
| Tab through the header | Skip link appears first, focus rings always visible |

## UI verification — 17/17 checks passed (`npm run verify:ui`)

Playwright drives the *redesigned* frontend against the live database. The script creates two
temporary events through the REST API as the organizer and deletes them at the end (registrations
cascade), so the demo data is left clean; audit-log rows from the run are kept on purpose.

| Check | Result |
|---|---|
| Landing hero + featured event cards render from real rows | PASS (6 cards) |
| Category chip filter updates the result count | PASS |
| Signed-in shell renders the sidebar navigation | PASS |
| Register for an event returns the backend message | PASS — "Registration confirmed. Your QR ticket is ready." |
| My Tickets shows a database-issued `CF-…` code | PASS |
| Organizer scanner: valid ticket | PASS — "Attendance recorded. Welcome!" |
| Organizer scanner: same ticket again | PASS — "Check-in failed / already used" |
| Participant list shows the attended student | PASS |
| Cancel asks for confirmation, then reports the RPC message | PASS — dialog → "Registration cancelled." |
| Role change is behind a confirmation dialog | PASS |
| Admin cannot edit their own role | PASS |
| Signed-out visit to `/admin` and `/dashboard` | PASS — redirected to `/login` |

```bash
npm run dev                     # terminal 1
SUPABASE_URL=... SUPABASE_KEY=... npm run verify:ui   # terminal 2
```

## Responsive audit (`npm run screenshots`)

Walks 23 routes × 5 widths (1440 / 1280 / 768 / 390 / 360) for all three roles, asserting
`documentElement.scrollWidth <= innerWidth` and reporting the widest offending elements.

Last run: **PASS — no horizontal overflow**, 25 screenshots written to `docs/screenshots/`
(`01`–`26`, including mobile 390/360 and tablet 768). Only console output is the Vite HMR
websocket notice, which does not exist in a production build.

### Still manual
Visual/UX review (`npm run screenshots` renders the pages for inspection) and cross-browser QR camera scanning, which needs a real device with a camera.

## Manual checklist (run against live Supabase — several rows are already covered by `verify:live`)
| # | Scenario | Expected |
|---|----------|----------|
| 1 | Student signs up + logs in | Profile created as `student` |
| 2 | Browse/search/filter events | Published events only |
| 3 | Register with seats left | `confirmed` + QR ticket |
| 4 | Duplicate registration | Rejected with clear message |
| 5 | Two students race for last seat | One confirmed, one waitlisted (row lock) |
| 6 | Full event registration | Waitlisted with position |
| 7 | Confirmed student cancels | Seat freed |
| 8 | Oldest waitlisted promoted | Confirmed + ticket + notification |
| 9 | Student opens organizer route | Redirected to dashboard |
| 10 | Organizer opens another's event | RLS denies |
| 11 | Invalid QR scanned | Rejected |
| 12 | Same QR scanned twice | Second scan rejected |
| 13 | Valid check-in | `attended` + audit entry |
| 14 | Register after deadline | Rejected |
| 15 | Register for cancelled event | Rejected |
| 16 | Non-admin calls `admin_set_role` | Rejected |

## Concurrency test (SQL)
Open two SQL sessions; run `select register_for_event(...)` concurrently for a 1-seat event with two different users. Exactly one must return `confirmed`.

## Known limitations
Concurrency test must be executed against the live DB — not claimed as passed until run.
