# CampusFlow Architecture

![System architecture](docs/architecture.svg)

## System
Browser (React SPA) → Supabase (Postgres + Auth + RLS + RPC). No custom API server. Deployed on Vercel (static SPA with rewrites).

## Data model
- `profiles` 1—N `events` (organizer_id)
- `events` 1—N `event_registrations` (unique event_id+user_id)
- `events` 1—N `event_announcements`; `profiles` 1—N `notifications`; `profiles` 1—N `audit_logs`
- `event_seat_counts` view: occupied = confirmed+attended

## Backend workflow (RPC)

All four functions are `SECURITY DEFINER` with `set search_path = public`, and they use only core Postgres functions (`gen_random_uuid`) so nothing depends on extension schemas.
1. `register_for_event(p_event_id)` — auth check → `FOR UPDATE` lock → status/window checks → duplicate check → seat count → confirm (generate `CF-` ticket) or waitlist → audit log.
2. `cancel_event_registration(p_registration_id)` — ownership check → lock → cancel → if a confirmed seat freed, promote oldest waitlisted (new ticket + notification + audit) atomically.
3. `check_in_registration(p_event_id, p_ticket_code)` — organizer/admin check → ticket match → one-time `attended` transition → audit.
4. `publish_announcement(p_event_id, p_title, p_message)` — organizer/admin only; inserts the announcement, fans out one notification per confirmed/waitlisted student, audits the count.
5. `mark_no_show(p_registration_id)` — organizer/admin only; `confirmed → no_show`, once.
6. `admin_set_role(p_user_id, p_role)` — admin-only role grant + audit.

Note: client-side inserts into `notifications`, `event_registrations` and `audit_logs` are denied by RLS, so the browser cannot fake a notification or a seat — those writes exist only inside these functions.

## Frontend
React Router routes per role; `ProtectedRoute` enforces roles client-side (server enforces via RLS/RPC). Pages call `supabase.rpc(...)` for sensitive ops and plain queries for reads.

One `AppLayout` chooses the shell: `AppShell` (role-aware sidebar + topbar + mobile drawer) for
signed-in users, `PublicShell` (public header/footer) for guests. Presentation is a token layer
plus a small component kit — `src/index.css` (`@theme` tokens: paper, ink, stamp accent, hairlines)
and `src/components/ui/*` (`Button`, `Badge`, `PageHeader`, `StatCard`, `EmptyState`,
`FormField`/`PasswordField`, `DataTable`, `Modal`/`ConfirmDialog`, `SearchBar`, `Icon`,
`QRCodeDisplay`). Domain components (`EventCard`, `EventStub`-style ticket markup, `AppShell`,
`AuthShell`, `Brand`) compose them; pages hold only data loading and
state. No data is hardcoded in the view layer: seat counts come from `event_seat_counts_for`,
tickets from `event_registrations.ticket_code`, notifications and audit rows from their tables.

Routes (27): public `/`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/explore`,
`/events/:id`; student `/dashboard`, `/my-registrations`, `/my-tickets`, `/notifications`,
`/profile`, `/security`, `/mfa`; organizer/admin `/organizer`, `/organizer/create`,
`/organizer/events`, `/organizer/events/:id/edit`, `/organizer/events/:id/participants`,
`/organizer/announcements`, `/organizer/scanner`; admin `/admin`, `/admin/users`,
`/admin/organizers`, `/admin/events`, `/admin/audit`; catch-all `*` → 404.
