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
