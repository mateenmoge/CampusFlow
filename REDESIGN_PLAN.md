# Redesign plan (frontend only) — implemented

## Phase 1 — audit (done)

**Routes (25, all must survive):** `/`, `/login`, `/register`, `/forgot-password`, `/reset-password`,
`/explore`, `/events/:id`, `/dashboard`, `/my-registrations`, `/my-tickets`, `/notifications`,
`/profile`, `/security`, `/mfa`, `/organizer`, `/organizer/create`, `/organizer/events`,
`/organizer/events/:id/edit`, `/organizer/events/:id/participants`, `/organizer/scanner`,
`/admin`, `/admin/users`, `/admin/events`, `/admin/audit`, `*`

**Backend contracts that must not change:**
| Contract | Used by |
|---|---|
| `rpc('register_for_event', { p_event_id })` | EventDetail |
| `rpc('cancel_event_registration', { p_registration_id })` | My Registrations |
| `rpc('check_in_registration', { p_event_id, p_ticket_code })` | Scanner |
| `rpc('publish_announcement', { p_event_id, p_title, p_message })` | Participants |
| `rpc('mark_no_show', { p_registration_id })` | Participants |
| `rpc('admin_set_role', { p_user_id, p_role })` | Admin Users |
| `rpc('event_seat_counts_for', { p_event_ids })` | seat counts everywhere |
| tables: `profiles`, `events`, `event_registrations`, `event_announcements`, `notifications`, `audit_logs` | all pages |
| `event_registrations` embed: `profiles!event_registrations_user_id_fkey` | Participants |
| embed `events(*)` → normalized via `normalizeRegistrations` | student pages |

**Also preserved:** Supabase auth (signup/signin/reset/2FA), realtime notification channels,
`ProtectedRoute` role guards, `attachSeatCounts`, `fetchWithRetry`, `isUpcoming`, toasts,
error boundaries, `/healthz`, backup + verification scripts.

## Phases 2–7 — what I'm building

- **Design tokens** in `index.css` (final, after the unslop pass — see `REDESIGN_REPORT.md` §0):
  canvas `#F2EFE7`, surface `#FBFAF5`, night sidebar `#1B1815`, stamp accent `#3B4A6B`,
  ink `#1E1A15`/`#453D33`/`#6C6459`, hairline `#DDD6C7`, toned moss / ochre / brick for status.
- **UI kit**: Icon, Button, Badge (+Event/Registration status), PageHeader, StatCard, EmptyState,
  FormField/PasswordField, DataTable (table → cards on mobile), Modal + ConfirmDialog, SearchBar,
  FilterDropdown, QRCodeDisplay, Skeleton, Toast (restyled). `EventCover` was deleted in the unslop
  pass; events are shown as register entries instead of gradient covers.
- **Shells**: `AppShell` (sidebar + topbar + mobile drawer) for signed-in users, `PublicShell`
  (marketing header/footer) for guests, switched by one `AppLayout`.
- **Pages**: landing, all auth, student (6), organizer (6), admin (4 + organizer directory).

## Deliberate deviations

- Admin **Settings** is not added: there is no backing data or mutation behind it, and inventing
  one would violate the "no fake functionality" rule. **Organizers** is added as a real filtered
  view of `profiles` (role = organizer).
- No new dependencies (icons are inline SVG; QR keeps `qrcode.react`).

## Status: complete (verified)

**Routes:** the 25 original routes all still work, unchanged paths and guards. Two routes were
*added* (nothing removed): `/organizer/announcements` (uses the existing `publish_announcement` RPC
and `event_announcements` table) and `/admin/organizers` (filtered `profiles` view + per-organizer
event counts).

**Files added**
| Path | Purpose |
|---|---|
| `src/components/ui/Icon.tsx` | inline SVG icon set (no new dependency) |
| `src/components/ui/Button.tsx` | `Button` + `ButtonLink` (primary/secondary/ghost/danger/success, sm/md/lg) |
| `src/components/ui/Badge.tsx` | `Badge`, `EventStatusBadge`, `RegistrationStatusBadge`, `RoleBadge` |
| `src/components/ui/Cards.tsx` | `PageHeader`, `StatCard`, `EmptyState`, `SectionHeading` |
| `src/components/ui/Form.tsx` | `FormField`, `PasswordField` (visibility toggle, aria-invalid) |
| `src/components/ui/DataTable.tsx` | responsive table → stacked cards below `md` |
| `src/components/ui/Modal.tsx` | `Modal` + `ConfirmDialog` (Escape, scroll lock, focus restore) |
| `src/components/ui/SearchBar.tsx` | `SearchBar`, `FilterDropdown` |
| `src/components/ui/QRCodeDisplay.tsx` | ticket QR wrapper (keeps `qrcode.react`) |
| `src/components/EventCard.tsx` | register entry: mono date leaf, category, venue, seats left |
| `src/components/AppShell.tsx` | sidebar (role-aware groups), topbar, mobile drawer, unread badge |
| `src/components/PublicShell.tsx` | marketing header/footer + content padding for non-landing routes |
| `src/components/AuthShell.tsx` | two-column auth surface |
| `src/components/AppLayout.tsx` | one switch: `AppShell` when signed in, `PublicShell` otherwise |
| `src/components/Brand.tsx` | logo mark (inline SVG) |
| `src/lib/nav.ts` | role → navigation groups |

**Files rewritten:** `src/index.css` (token system + component classes), `src/App.tsx` (layout switch +
2 new routes, same lazy/error-boundary per route), `src/pages/{Landing,Auth,Explore,EventDetail,
StudentPages,OrganizerPages,AdminPages,ForgotPassword,ResetPassword,MfaVerify,Security,NotFound}.tsx`,
`src/components/{Toast,ErrorState,Skeleton}.tsx`, `scripts/screenshots.mjs` (overflow audit).

**Files deleted:** `src/components/Layout.tsx` (replaced by `AppShell`/`PublicShell` + `AppLayout`).

**Never touched:** `supabase/migrations/*`, `supabase/tests`, `src/lib/{supabase,types,retry,isUpcoming}.ts`,
`src/context/AuthContext.tsx`, `src/components/ProtectedRoute.tsx`, `scripts/{verify-*,load-test,backup}`.
No dependency added or removed.

**Verification for this redesign:** `npx tsc -b` clean · `npm run build` clean · `npm run test` 63/63 ·
`npm run verify:live` 15/15 · `verify:auth` 5/5 · `verify:2fa` 6/6 · `verify:realtime` PASS ·
`load:test` 15×3, zero overbooks, p95 408 ms · new `npm run verify:ui` 17/17 · overflow audit PASS
(23 routes × 5 widths) · 26 screenshots currently present.
