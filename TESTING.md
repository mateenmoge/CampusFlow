# CampusFlow Testing

## Automated — 30 passing tests (`npm run test`)

**`supabase/tests/rpc.test.ts` (24 tests)** — runs the *actual* `supabase/migrations/001_initial.sql` against PGlite (Postgres 17 compiled to WASM) with Supabase-compatible `auth.users` / `auth.uid()` shims, then calls the RPCs as the `authenticated` role so RLS really applies:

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

**`src/lib/types.test.ts` (3)** — seat-count math (capacity minus confirmed, clamped at 0, missing counts).
**`src/pages/pages.test.tsx` (3)** — jsdom render smoke tests: Landing, Login (email + password inputs), Explore.

`npm run build` — TypeScript strict typecheck + production bundle, routes code-split into separate chunks.

### Not covered automatically
PGlite is single-connection, so genuine **parallel** lock contention cannot be simulated. The row-lock logic (`SELECT … FOR UPDATE`) is exercised sequentially above and must additionally be confirmed on the live Supabase project with the SQL below — do not claim it as passed until you run it.

```sql
-- Session 1 and Session 2, event with capacity 1:
select public.register_for_event('<event-id>');
-- Expected: exactly one returns {"status":"confirmed"}, the other {"status":"waitlisted"}
```

## Manual checklist (run against live Supabase)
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
