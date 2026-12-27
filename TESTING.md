# CampusFlow Testing

## Automated
- `npm run test` — Vitest unit tests for seat-count helpers (`src/lib/types.test.ts`).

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
