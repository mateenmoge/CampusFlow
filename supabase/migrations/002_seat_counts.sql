-- CampusFlow 002 — public seat availability
--
-- The UI needs "N seats left" on event cards. Counting registrations client-side is
-- impossible (RLS only exposes a student's own rows), so availability is exposed
-- through an aggregate function that respects event visibility.
--
-- The event_seat_counts VIEW is kept for SQL/admin use, but its SELECT grant is
-- removed: a view owned by postgres would otherwise bypass RLS on registrations.

create or replace function public.event_seat_counts_for(p_event_ids uuid[])
returns table (event_id uuid, occupied int, waitlisted int)
language sql stable security definer set search_path = public as $$
  select e.id,
         (count(r.id) filter (where r.status in ('confirmed', 'attended')))::int,
         (count(r.id) filter (where r.status = 'waitlisted'))::int
    from public.events e
    left join public.event_registrations r on r.event_id = e.id
   where e.id = any(p_event_ids)
     -- only events this caller may already see
     and (e.status = 'published' or e.organizer_id = auth.uid() or public.is_admin())
   group by e.id;
$$;

revoke all on function public.event_seat_counts_for(uuid[]) from public;
grant execute on function public.event_seat_counts_for(uuid[]) to anon, authenticated;

-- Aggregate counts only; no direct view access (would bypass RLS on the join).
revoke all on public.event_seat_counts from anon, authenticated;
