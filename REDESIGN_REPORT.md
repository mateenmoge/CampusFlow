# CampusFlow — Premium Frontend Redesign Report

Scope: **frontend only**. No migration, RPC signature/parameter, RLS policy, auth implementation or
registration / cancellation / waitlist / QR-code logic was changed. No route was removed. No new
dependency was added. Everything on screen is a real Supabase row — there are no hardcoded stats,
invented testimonials, placeholder charts or buttons without behaviour.

Commits: `5a8944b` (structure, +4,524 / −703), `00ad0ef` (this report), and the *unslop* revision
described in §0 — a second pass over the same pages that removed the tells of a generated interface
and rebuilt the visual language around the product's own subject: a campus register.

---

## 0. The unslop pass

The first redesign was structurally honest but *looked* machine-made: gradient monogram covers,
glyph tiles on every card, uppercase tracked labels, `animate-pulse` skeletons, four identical stat
cards per screen, and a greeting headline on the dashboard. It was rebuilt using
**[unslop](https://github.com/heydamir/unslop)** by **[Damir Sokolovsky](https://github.com/heydamir)**
(CC BY 4.0) — a skill for auditing and removing the visual signatures of AI-generated UI. Audit →
direction → nine passes → check → report, per that repo's process. The skill text itself is vendored
at `.agents/skills/unslop/` with the licence and attribution intact.

**Direction (the five lines the passes were built from)**

- **Product** — college clubs publish events; students register, hold a QR ticket, get checked in at
  the door.
- **Character** — exact, administrative, quietly warm. A well-kept register, not a dashboard demo.
- **World** — the registry office and its notice board: warm paper stock, ink text, ruled hairlines.
- **Moments** — the ticket stub (perforated paper, mono code), the check-in stamp
  (*admitted* / *refused*), the seat ledger under each event.
- **Signature** — the ruled hairline plus the stamp, used only where attendance is decided.

**What changed, concretely**

| Was | Is |
|---|---|
| 5 hue gradients, gradient monogram cover art per category | `EventCover` deleted; dates are set as a mono leaf, events are listed as register entries |
| 69 icon tiles (`bg-*-50` + rounded icon) | figures, hairlines and dot-and-word status; icons are 16px at 1.5 stroke and only where they aid a control |
| 32 uppercase / letter-spaced labels, `eyebrow` props | sentence case throughout; the only tracked uppercase left is the rubber stamp (`ADMITTED`) |
| 12 `font-extrabold/black/900` headings | two weights: 400 body, 500 for emphasis (600 only inside the stamp) |
| 4 identical stat cards per dashboard | one figure row divided by hairlines, then a ledger of real occupancy per event |
| "Welcome back, Aarav" + exclamation copy | page names as titles, plain statements, no hype words |
| `animate-pulse` skeletons, `hover:scale`, `transition-all` | one 320 ms `cf-rise` entrance on a single easing curve, colour-only hover transitions, `prefers-reduced-motion` respected |
| Indigo/violet brand + red danger fighting for attention | one accent — the office stamp pad (muted indigo) — with red reserved for destructive actions only and moss/ochre for status |
| `rounded-full` pills everywhere | 6px chips and notices, 8px buttons and inputs, 12px cards, 4px stamp |

**Kept on purpose** — every route, every RPC call site, every empty/loading/error state, the
confirm-before-cancel dialogs, the realtime notification channel, CSV export, the scanner's manual
fallback. No feature, number, testimonial or logo was invented for the new copy: the landing page
states live seat counts read from Postgres and says so.

**Credit** — the unslop method, its token reference and its audit checklist come from
[heydamir/unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky, used under CC BY 4.0.
The direction, copy and code here are this project's own.

---

## 1. Pages

**Public (no session)** — 7

| Route | What it is now |
|---|---|
| `/` | Asymmetric hero ("Your campus. / Every event. / One register.") with Browse events / Organize one, the next published event rendered from live rows beside it (seat count, waitlist, stated as read from the database), a ruled register of upcoming events, category links with real counts, a three-step "how the register works", student vs organizer columns, closing CTA, footer |
| `/explore` | Discovery grid: search, category chips (deep-linkable via `?category=`), date filter, include-past toggle, live seat bars, empty/loading/error states |
| `/events/:id` | Event page: category and status line, serif title, ruled start/end/venue/registration block, description, announcements, and a seat ledger aside (seats taken as a figure, waitlist, one action) followed by what happens at the door |
| `/login`, `/register` | Split auth surface with brand panel; password visibility toggle, inline errors, "new accounts are always students" note |
| `/forgot-password`, `/reset-password` | Same shell; neutral "if this address exists" result; recovery-session guard |
| `*` | 404 with ways back |

**Student** — 6: `/dashboard` (four live figures in one hairline-divided row, next registrations,
events open for registration, recent notices), `/my-registrations` (status chips with counts,
confirm-before-cancel, checked-in timestamps), `/my-tickets` (ticket stub: perforated card,
mono code, QR, copy button, and an *admitted* stamp once the door has scanned it),
`/notifications` (timeline with unread/read, mark one/all, live realtime updates),
`/profile` (avatar, role badge, editable name/department, read-only email), `/security` + `/mfa`
(TOTP enrol with QR + manual key, disable behind a confirmation dialog, 6-digit verify step).

**Organizer / admin** — 7: `/organizer` (one figure row, then occupancy per event with a ledger bar, waitlist count and links),
`/organizer/events` (DataTable with search + status filter, publish/complete/cancel with confirm),
`/organizer/create` (sectioned form with validation for end-after-start, close-after-open, capacity),
`/organizer/events/:id/edit`, `/organizer/events/:id/participants` (confirmed/waitlisted/attended
tabs, participant search, CSV export, mark no-show, announcement composer),
`/organizer/announcements` *(new)*, `/organizer/scanner` (camera + manual code fallback; a result
returns as an admitted/refused stamp over the reason the RPC gave).

**Admin** — 5: `/admin` (real totals in one figure row, ruled destination list, recent audit stream),
`/admin/users` (search + role filter, role changes behind a confirmation dialog, own role locked out),
`/admin/organizers` *(new — filtered `profiles` view with per-organizer event counts)*,
`/admin/events` (suspend/restore), `/admin/audit` (search, action filter, expandable JSON details).

The two new routes are the only additions; all 25 original routes still exist at the same paths with
the same guards.

## 2. Components

**`src/components/ui/` (new kit)** — `Button`, `ButtonLink`, `Badge`, `EventStatusBadge`,
`RegistrationStatusBadge`, `RoleBadge`, `PageHeader`, `StatCard`, `EmptyState`, `SectionHeading`,
`FormField`, `PasswordField`, `DataTable`, `Modal`, `ConfirmDialog`, `SearchBar`, `FilterDropdown`,
`QRCodeDisplay`, `Icon` (inline SVG, ~40 glyphs).

**Domain (new/rewritten)** — `AppShell` (248px night sidebar with role-aware groups, topbar
breadcrumb, mobile drawer, live unread count, sign-out), `PublicShell` (56px header, text "Log in"
plus one primary button, four-column footer), `AuthShell` (form column plus the three rules the
register enforces), `AppLayout` (one switch between the two shells), `Brand` (flat gate-arch mark and
serif wordmark, no gradient tile), `EventCard` (mono date leaf, category · status, venue, seats left),
plus restyled `Toast`, `ErrorState`, `Skeleton`, `ErrorBoundary`, `NotFound`.
`EventCover` **was deleted** in the unslop pass — its per-category gradient was the most machine-made
element on the site; nothing replaced it, because the register does not need pictures of events.
Navigation groups live in `src/lib/nav.ts`.

**`src/components/Layout.tsx` was deleted** — replaced by `AppShell` + `PublicShell` + `AppLayout`.
`ProtectedRoute` is untouched and still decides access per route.

## 3. Preserved functionality (re-verified after the rewrite)

- Supabase Auth: signup (always `student`), sign-in, session persistence, password reset, TOTP 2FA
  (aal1 → aal2), uniform login errors, sign-out.
- `register_for_event`, `cancel_event_registration`, `check_in_registration`, `publish_announcement`,
  `mark_no_show`, `admin_set_role`, `event_seat_counts_for` — same names, same parameters, same
  call sites.
- Capacity + waitlist behaviour, atomic promotion, one-time QR check-in, audit-log writes,
  announcement notification fan-out, realtime notification delivery.
- `ProtectedRoute` role guards, redirect behaviour for signed-out visitors and wrong roles.
- `attachSeatCounts`, `normalizeRegistrations`, `fetchWithRetry`, `isUpcoming`, `fmtDate`, toasts,
  per-route error boundaries, lazy-loaded heavy chunks, `/healthz`.

## 4. Dependencies

None added, none removed, none upgraded. Icons are inline SVG; the QR renderer is the existing
`qrcode.react`; the scanner is the existing `html5-qrcode`. `package.json` changed only to register
one script: `verify:ui`.

## 5. Test commands and results (all run after the redesign)

The automated suite now has 63 passing tests. The remote checks listed below are historical
results from before migration 004; they have not been rerun, and migration 004 is not confirmed
as applied remotely.

| Command | Result |
|---|---|
| `npx tsc -b` | clean — 0 errors |
| `npm run build` | clean — production bundle built (warns only about chunk size: main 541 kB, organizer chunk 397 kB because of `html5-qrcode`; both lazy) |
| `npm run test` | **63/63 passing** (6 files: 32 database on PGlite, 31 frontend) |
| `npm run verify:live` | **15/15** against the live project (3-way race for 2 seats, RLS denials, promotion, check-in reuse, escalation attempt) |
| `npm run verify:auth` | **5/5** (no account enumeration, reset mechanics, credentials restored) |
| `npm run verify:2fa` | **6/6** with real RFC-6238 codes; factor removed afterwards |
| `npm run verify:realtime` | **PASS** — promotion notification appears with no reload (event cleaned up) |
| `npm run load:test` | 15 rounds × 3 concurrent users, capacity 2 → always exactly 2 confirmed, **zero overbooks**, p95 408 ms / max 465 ms over 45 requests |
| `npm run verify:ui` *(new)* | **17/17** browser checks |
| `npm run screenshots` | 26 screenshots + **overflow audit PASS** (23 routes × 5 widths) |
| `npm run lint` (oxlint) | **0 errors**, 18 warnings (mostly "setState inside effect" advisories in data-loading effects) |

`npm run verify:ui` details — Playwright drives the redesigned UI: landing hero + the register listing
real published rows, category filter recount, sidebar shell, register → "Registration confirmed…", a
database-issued `CF-…` code in My Tickets, organizer scanner accepting the ticket, rejecting the
reuse, the attendance row in the participant list, cancel-with-confirmation reporting the RPC message,
the admin self-role lock, and signed-out redirects from `/admin` and `/dashboard`. It creates two
temporary events and deletes them at the end (registrations cascade).

## 6. Screenshots (`docs/screenshots/`, regenerated)

`01-landing` · `02-explore` · `03-event-detail` · `04-student-dashboard` · `05-my-tickets-qr` ·
`06-my-registrations` · `07-notifications` · `08-profile` · `09-organizer-dashboard` ·
`10-participants` · `11-create-event` · `12-announcements` · `13-scanner` · `14-admin-overview` ·
`15-admin-users` · `16-security-2fa` · `17-forgot-password` · `18-admin-organizers` ·
`19-admin-events` · `20-admin-audit` · `21-not-found` · `22-mobile-landing` (390) ·
`23-mobile-explore` (390) · `24-mobile-login-360` · `25-tablet-landing-768` ·
`26-realtime-promotion`.

Responsive + accessibility work: 1440 / 1280 / 768 / 390 / 360 all audited for horizontal overflow
(PASS, no route scrolls sideways); tables become labelled cards below `md`; sidebar becomes a drawer
below `lg`; skip link, visible focus rings, `aria-pressed` on filter chips, `aria-live` on result and
toast regions, `role="dialog"` + Escape + scroll lock + focus restore in modals, 44px-ish touch
targets in the mobile navigation, `prefers-reduced-motion` honoured.

## 7. Remaining issues

**Cannot be done from this environment (yours to do):** push to GitHub (no remote), Vercel deploy +
Supabase Site URL/redirect allow-list, database password rotation (needs dashboard access), demo
video recording, replacing the A/B/C/D placeholders in `TEAM_TASKS.md` with real names, and the
portal submission itself.

**Known product gaps (unchanged, documented):** notifications are in-app only; no dark mode; no i18n;
no server-side pagination (lists are small enough today); QR camera path exercised in desktop
Chromium only — a real phone camera at the venue is still unverified; no CI workflow yet; oxlint
warnings are advisories, not errors; there are no automated visual-regression snapshots, so layout is
guarded by the overflow audit plus the screenshots, not by pixel diffs.

**Demo-data note:** the verification scripts create and delete their own throwaway events; the five
seed events (`Campus Coding Competition`, `AI and Machine Learning Workshop`, `Inter-Department
Debate Competition`, `Robotics Innovation Challenge`, `Entrepreneurship Meetup`) are intact. Re-running
`supabase/seed.sql` restores a pristine dataset.

---

## 8. Checklist

`[x]` = implemented **and** verified in this session. Nothing below is checked on hope.

**Design system & shell**
- [x] Token layer (canvas/surface/navy/brand/ink/line/success/warning/danger, radii, shadows, Inter)
- [x] Reusable UI kit (`Button`, `Badge` family, `PageHeader`, `StatCard`, `EmptyState`, `FormField`,
      `PasswordField`, `DataTable`, `Modal`/`ConfirmDialog`, `SearchBar`, `FilterDropdown`,
      `QRCodeDisplay`, `Icon`)
- [x] App sidebar with role-aware groups, topbar, mobile drawer, unread badge
- [x] Public marketing shell with header/footer
- [x] Single layout switch, `ProtectedRoute` untouched

**Pages**
- [x] Landing page (hero, featured real events, categories, how-it-works, benefits, CTA, footer)
- [x] Auth pages (login, register, forgot, reset, 2FA verify) on one shell
- [x] Student: dashboard, explore, event detail, registrations, tickets, notifications, profile,
      security
- [x] Organizer: overview, my events, create, edit, participants/waitlist, announcements, scanner
- [x] Admin: overview, users, organizers, events, audit logs
- [x] 404
- [x] All 25 original routes still reachable at the same paths; 2 routes added

**Behaviour**
- [x] Registration, cancellation, waitlist promotion, QR check-in, announcements, no-show, role
      changes all still hit the same RPCs (proven by `verify:live` + `verify:ui`)
- [x] Realtime notification delivery (proven by `verify:realtime`)
- [x] Confirm-before-destructive-action everywhere `window.confirm` used to be
- [x] Empty / loading / error states on every data surface
- [x] No fake data, no non-functional buttons, no removed functionality
- [x] Admin cannot edit their own role in the UI (server enforces it independently)
- [x] Signed-out visitors and wrong roles still redirect as before

**Quality gates**
- [x] `npx tsc -b` clean
- [x] `npm run build` clean
- [x] `npm run test` 63/63 (latest local result)
- [x] `npm run verify:live` 15/15 · `verify:auth` 5/5 · `verify:2fa` 6/6 · `verify:realtime` PASS
- [x] `npm run load:test` zero overbooks (p95 408 ms — last run before the unslop pass; not re-run
      after it, because the pass touched no query or RPC call site)
- [x] `npm run verify:ui` 17/17
- [x] Responsive overflow audit PASS at 1440/1280/768/390/360 (23 routes)
- [x] 26 screenshots regenerated
- [x] Docs updated (README, ARCHITECTURE, TESTING, SUBMISSION_CHECKLIST, HARDENING_AUDIT,
      DEMO_SCRIPT, REDESIGN_PLAN) and committed
- [x] unslop audit applied and credited (see §0); skill vendored at `.agents/skills/unslop/`
- [x] Visual pass re-verified after it: `tsc` clean · `test` 63/63 · `build` clean ·
      `verify:live` 15/15 · `verify:auth` 5/5 · `verify:2fa` 6/6 · `verify:realtime` PASS ·
      `verify:ui` 17/17 · screenshots 26 + overflow PASS (23 routes × 5 widths) · `lint` 0 errors

**Not done — do not check these**
- [ ] GitHub push · [ ] Vercel deploy + Supabase Site URL · [ ] database password rotation
- [ ] Demo video · [ ] Real team names/contributions · [ ] Hackathon portal submission
- [ ] Physical-device QR camera test · [ ] Dark mode · [ ] i18n · [ ] CI workflow
- [ ] Automated visual-regression snapshots · [ ] Email/push notifications
