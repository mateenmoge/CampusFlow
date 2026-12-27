# CampusFlow — One Campus. Every Event. Zero Registration Chaos.

College event creation, registration, capacity management, waitlists, announcements and QR attendance — replacing the WhatsApp + Google Forms + spreadsheet workflow.

**Theme:** Beyond the Group Chat · **Focus area:** Clubs and Events · **Hackathon:** Lambda Hackathon @ IIT Hyderabad

## Problem
Campus events run on WhatsApp groups (announcements get buried), Google Forms (no capacity logic, no waitlist, no attendance), and spreadsheets (manual seat counts, duplicate entries, last-minute chaos). Students miss updates; organizers drown in manual lists.

## Solution
One connected lifecycle: student discovers → registers (confirmed or waitlisted, atomically) → gets a QR ticket → receives announcements/notifications → organizer scans QR for one-time attendance. Cancellation auto-promotes the oldest waitlisted student. Everything is enforced in Postgres, not in the browser.

## Features
- Auth (Supabase email/password) with **password reset** and optional **TOTP two-factor**
- Roles: student / organizer / admin (never self-assigned)
- Event CRUD (draft/published/cancelled/completed), discovery with search + filters
- Transaction-safe `register_for_event` RPC with row locking — no overbooking
- QR tickets (backend-generated `CF-…` codes), waitlist promotion on cancel
- **Live notifications via Supabase Realtime** (waitlist promotions appear without a reload)
- Announcements with atomic notification fan-out, CSV export, QR scanner with manual fallback, no-show marking
- Admin role grants, event suspend/restore, audit logs

## Stack
React 19 + TypeScript + Vite + Tailwind CSS 4 · React Router · Supabase (Postgres, Auth, RLS, RPC) · qrcode.react · html5-qrcode · Vercel

## Frontend design system
A single design-token layer (`src/index.css`, Tailwind 4 `@theme`) drives every screen: canvas
`#F6F8FC`, surface white, navy sidebar `#101B35`, brand `#4263EB`, ink `#172033`/`#68738A`,
line `#E7EBF2`, success/warning/danger for state. 12–18px radii, 8px spacing rhythm, one restrained
shadow scale, Inter, `prefers-reduced-motion` respected.

Reusable components live in `src/components/ui/`: `Button`/`ButtonLink`, `Badge` +
`EventStatusBadge`/`RegistrationStatusBadge`/`RoleBadge`, `PageHeader`, `StatCard`, `EmptyState`,
`SectionHeading`, `FormField`/`PasswordField`, `DataTable` (real table ≥ md, stacked cards below),
`Modal`/`ConfirmDialog` (focus trap-lite, Escape, scroll lock), `SearchBar`, `FilterDropdown`,
`QRCodeDisplay`, `Icon` (inline SVG — no icon dependency). Domain components: `EventCard`,
`EventCover`, `AppShell` (sidebar + topbar + mobile drawer), `PublicShell` (marketing header/footer),
`AuthShell`, `Brand`, `Toast`, `Skeleton`, `ErrorState`, `ErrorBoundary`.

Every number, badge, ticket and notification on screen comes from Supabase — there are no hardcoded
demo cards, fake charts or decorative buttons. Layout is verified for horizontal overflow at
1440 / 1280 / 768 / 390 / 360 px (`npm run screenshots` runs the audit and prints PASS/FAIL).

## Live demo
The app is wired to a live Supabase project (`ap-south-1`). Demo accounts (demo data only):

| Role | Email | Password |
|---|---|---|
| Student | `student@demo.test` | `CampusFlow@2026` |
| Student | `student2@demo.test` | `CampusFlow@2026` |
| Organizer | `organizer@demo.test` | `CampusFlow@2026` |
| Admin | `admin@demo.test` | `CampusFlow@2026` |

`npm run verify:live` re-runs the end-to-end checks against the live backend (including a real
parallel race for the last seat). `npm run verify:ui` drives the redesigned UI in Chromium and
asserts the user-visible result of register → QR ticket → check-in → reuse-rejection → cancel.
`npm run screenshots` regenerates `docs/screenshots/` and the responsive overflow audit.

![Landing page](docs/screenshots/01-landing.png)

## Architecture
![CampusFlow architecture](docs/architecture.svg)

See [ARCHITECTURE.md](ARCHITECTURE.md). Frontend talks only to Supabase via the publishable key + RLS. All sensitive writes go through `SECURITY DEFINER` RPC functions with a locked `search_path`.

## Database
`profiles`, `events`, `event_registrations`, `event_announcements`, `notifications`, `audit_logs` — see `supabase/migrations/001_initial.sql`.

## Concurrency
`register_for_event` locks the event row (`SELECT … FOR UPDATE`), counts confirmed+attended seats, then confirms or waitlists. Two simultaneous requests for the last seat serialize on the row lock — overbooking is impossible. `cancel_event_registration` locks, cancels, and promotes the oldest waitlisted student in the same transaction.

## Security & RLS
Secrets: the client only ever holds the publishable key. The database password, `service_role` and
`sb_secret_...` keys stay out of the repo; the DB password lives in the gitignored `.secrets/`
file, and rotation is documented in [SETUP_FOR_BEGINNERS.md](SETUP_FOR_BEGINNERS.md#rotating-the-database-password).

RLS on every table. Students manage only their own data; organizers only their own events; admins via `admin_set_role`. Direct writes to registrations/notifications/audit are denied — RPCs only. No service-role key in frontend.

## Setup
See [SETUP_FOR_BEGINNERS.md](SETUP_FOR_BEGINNERS.md) for step-by-step Supabase + Vercel instructions.

```bash
npm install
cp .env.example .env   # fill VITE_SUPABASE_URL + VITE_SUPABASE_PUBLISHABLE_KEY
npm run dev            # http://localhost:5173
```

The UI runs without env vars (public pages render), but login/events need a Supabase project.

## Tests
- `npm run test` → **54 passing**: 27 database tests executing the real migrations against Postgres (PGlite/WASM) plus 27 frontend unit/render tests.
- `npm run verify:live` → **15/15 checks** against the live project, including 3 students racing for 2 seats in parallel (exactly 2 confirmed, 1 waitlisted) and RLS denial checks.
- `npm run build` → strict typecheck + production bundle.
- `npm run verify:auth` → 5/5 (no account enumeration, reset mechanics)
- `npm run verify:2fa` → 6/6 with real TOTP codes
- `npm run verify:ui` → **17/17** browser checks: landing, filters, registration result, QR ticket code, valid check-in, reused-ticket rejection, attendance row, cancel-with-confirmation, admin self-role lock, signed-out redirects
- `npm run screenshots` → 25 screenshots + **overflow PASS** (23 routes × 5 widths)
- `npm run load:test` → 15 races × 3 users, zero overbooks, p95 408 ms (max 465 ms)
- `bash scripts/backup.sh` → verified 52 kB `pg_dump` of the live schema.
- `npm audit` → 0 vulnerabilities.

A per-item review of 100+ production-hardening items (what's done, what's deliberately out of scope and why): [HARDENING_AUDIT.md](HARDENING_AUDIT.md).

Details: [TESTING.md](TESTING.md).

## Reliability & security posture
Error boundaries on every route, retry-able error states, 15 s request timeouts, skeleton loading,
CSP + HSTS + `X-Frame-Options` headers, keyboard skip link, `prefers-reduced-motion` support.
Secrets: publishable key only in the client.

## Limitations
In-app notifications only (no push/SMS/email configured). No payments. Single-tenant college deployment.

## Future scope
Email digests, calendar export, team-based organizer permissions, QR reprint controls.

## Team contributions
See [TEAM_TASKS.md](TEAM_TASKS.md).

## AI disclosure
This project was built with AI coding assistance (Arena.ai agent). All code is original to this team, written after the problem statement release. No pre-built hackathon projects were copied.
