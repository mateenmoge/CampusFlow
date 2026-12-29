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
The interface is built as a **campus register**: warm paper stock, ink text, ruled hairlines, and one
office-stamp accent. A single token layer (`src/index.css`, Tailwind 4 `@theme`) drives every screen —
canvas `#F2EFE7`, card stock `#FBFAF5`, night sidebar `#1B1815`, stamp accent `#3B4A6B` (reserved for
links, the unread mark and the active nav edge), ink `#1E1A15`/`#453D33`/`#6C6459`, hairline
`#DDD6C7`, and toned moss / ochre / brick for status. Serif for titles, system sans for text, mono for
counts, codes and dates. Radii 4–6px (chips, notices), 8–10px (buttons, inputs), 12px (cards); a 4px
spacing grid; one 320 ms entrance on a single easing curve; `prefers-reduced-motion` respected.

The two moments that carry colour are the **ticket stub** (perforation, mono code, rubber stamp) and
the **check-in stamp** (*admitted* / *refused*). Everything else stays quiet: hairline rules, dot-and-word
status, tabular figures, sentence case, two font weights.

Reusable components live in `src/components/ui/`: `Button`/`ButtonLink`, `Badge` +
`EventStatusBadge`/`RegistrationStatusBadge`/`RoleBadge`, `PageHeader`, `StatCard`, `EmptyState`,
`SectionHeading`, `FormField`/`PasswordField`, `DataTable` (real table ≥ md, stacked cards below),
`Modal`/`ConfirmDialog` (focus trap-lite, Escape, scroll lock), `SearchBar`, `FilterDropdown`,
`QRCodeDisplay`, `Icon` (inline SVG — no icon dependency). Domain components: `EventCard` (a register
entry: mono date leaf, category, venue, seats left), `AppShell` (sidebar + topbar + mobile drawer),
`PublicShell` (public header/footer), `AuthShell`, `Brand` (flat gate-arch mark), `Toast`, `Skeleton`,
`ErrorState`, `ErrorBoundary`.

Every number, badge, ticket and notification on screen comes from Supabase — there are no hardcoded
demo cards, fake charts or decorative buttons, and the landing page says out loud that its seat counts
come from the live database.

The visual language was audited and rebuilt with **[unslop](https://github.com/heydamir/unslop)** by
**[Damir Sokolovsky](https://github.com/heydamir)** (CC BY 4.0), a method for removing the tells of
AI-generated UI. The skill is vendored, with its licence, at `.agents/skills/unslop/`; what was changed
and why is recorded in `REDESIGN_REPORT.md` §0. Layout is verified for horizontal overflow at
1440 / 1280 / 768 / 390 / 360 px (`npm run screenshots` runs the audit and prints PASS/FAIL).

## Demo accounts
Demo account identifiers used by the walkthrough (not credentials):

| Role | Email |
|---|---|
| Student | `student@demo.test` |
| Student | `student2@demo.test` |
| Organizer | `organizer@demo.test` |
| Admin | `admin@demo.test` |

No shared demo password is stored in the repository. Supply `DEMO_PASSWORD` through a
private local environment when using scripts that sign in. Disable these public demo accounts
or securely rotate their credentials before production.

The live backend/browser checks below have historical passing results from before migration 004;
they have not been rerun against the current remote project. They require a disposable Supabase
project because they create or modify test data and accounts.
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
- `npm run test` → **68 passing**: 37 database tests executing migrations 001, 002, 004 and 005 against Postgres (PGlite/WASM), plus 31 frontend unit/render tests. Migration 003 is not executed by PGlite. This is local verification, not a remote database check.
- `npm run verify:live` → historical result 15/15 before migration 004; not rerun for this change.
- `npm run build` → strict typecheck + production bundle.
- `npm run verify:auth`, `npm run verify:2fa`, `npm run verify:ui`, `npm run verify:realtime` and `npm run load:test` have prior reported results but are not revalidated against the current remote project. They use demo credentials and/or write backend data; run only against a disposable test project with a privately supplied `DEMO_PASSWORD`.
- `npm run screenshots` → 26 screenshots currently present; the responsive audit covers 23 routes × 5 widths.
- `bash scripts/backup.sh` and `npm audit` have historical results; neither was run as part of the current local verification.

A per-item review of production-hardening items (what's done, what's deliberately out of scope and why): [HARDENING_AUDIT.md](HARDENING_AUDIT.md). Migrations `004_authorization_privacy.sql` and `005_rpc_privilege_hardening.sql` are present locally and covered by local tests, but have not been verified or confirmed applied remotely. Before considering either for a remote project, check its migration history and run the read-only [policy preflight](supabase/audits/004_policy_preflight.sql) as described in [SETUP_FOR_BEGINNERS.md](SETUP_FOR_BEGINNERS.md). That preflight does not cover table-level grants or `TRUNCATE`; reported production table-privilege findings remain unresolved.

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

The interface was reviewed against [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky
(CC BY 4.0), a published method for removing the visual tells of AI-generated UI, and rebuilt to the
direction recorded in `REDESIGN_REPORT.md` §0. The skill's text is vendored unmodified at
`.agents/skills/unslop/` with its licence and citation.
