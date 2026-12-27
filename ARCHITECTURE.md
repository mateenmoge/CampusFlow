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
4. `admin_set_role(p_user_id, p_role)` — admin-only role grant + audit.

## Frontend
React Router routes per role; `ProtectedRoute` enforces roles client-side (server enforces via RLS/RPC). Pages call `supabase.rpc(...)` for sensitive ops and plain queries for reads.
