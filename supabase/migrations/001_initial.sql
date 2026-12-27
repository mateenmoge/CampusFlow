-- CampusFlow — initial schema, RLS, and transactional RPC functions
-- Run in Supabase SQL Editor or via `supabase db push`.
-- Uses only core Postgres functions (no extensions), so RPCs resolve correctly
-- inside SECURITY DEFINER functions with a locked search_path.

-- ============ TABLES ============
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  role text not null default 'student' check (role in ('student','organizer','admin')),
  department text,
  created_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null,
  category text not null,
  venue text not null,
  start_at timestamptz not null,
  end_at timestamptz not null,
  registration_opens_at timestamptz not null,
  registration_closes_at timestamptz not null,
  capacity int not null check (capacity > 0),
  status text not null default 'draft' check (status in ('draft','published','cancelled','completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_at > start_at),
  check (registration_closes_at >= registration_opens_at)
);
create index events_status_start_idx on public.events(status, start_at);
create index events_organizer_idx on public.events(organizer_id);

create table public.event_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null check (status in ('confirmed','waitlisted','cancelled','attended','no_show')),
  ticket_code text unique,
  created_at timestamptz not null default now(),
  checked_in_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (event_id, user_id)
);
create index regs_event_status_idx on public.event_registrations(event_id, status, created_at);
create index regs_user_idx on public.event_registrations(user_id);
create index regs_ticket_idx on public.event_registrations(ticket_code);

create table public.event_announcements (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  organizer_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  created_at timestamptz not null default now()
);
create index ann_event_idx on public.event_announcements(event_id, created_at desc);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  event_id uuid references public.events(id) on delete set null,
  title text not null,
  message text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notif_user_idx on public.notifications(user_id, created_at desc);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb,
  created_at timestamptz not null default now()
);
create index audit_created_idx on public.audit_logs(created_at desc);

-- ============ HELPERS ============
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

create trigger trg_events_touch before update on public.events
  for each row execute function public.touch_updated_at();
create trigger trg_regs_touch before update on public.event_registrations
  for each row execute function public.touch_updated_at();

-- Auto-create profile on signup (always student — role cannot be self-assigned)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email, role, department)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)), new.email, 'student', new.raw_user_meta_data->>'department')
  on conflict (id) do nothing;
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Seat counts view (confirmed + attended occupy seats)
create or replace view public.event_seat_counts as
select e.id as event_id, e.capacity,
  count(r.id) filter (where r.status in ('confirmed','attended')) as occupied,
  count(r.id) filter (where r.status = 'waitlisted') as waitlisted
from public.events e left join public.event_registrations r on r.event_id = e.id
group by e.id, e.capacity;

-- ============ RLS ============
alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.event_registrations enable row level security;
alter table public.event_announcements enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- profiles: read own + all profiles (needed for organizer participant names); update own non-role fields
create policy "profiles_select" on public.profiles for select using (true);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id)
  with check (auth.uid() = id and role = (select role from public.profiles where id = auth.uid()));
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id and role = 'student');

-- events: published visible to all; drafts visible to owner + admin; organizers manage own; admins manage all
create policy "events_select" on public.events for select using (
  status = 'published' or organizer_id = auth.uid() or public.is_admin()
);
create policy "events_insert" on public.events for insert with check (organizer_id = auth.uid());
create policy "events_update" on public.events for update using (organizer_id = auth.uid() or public.is_admin())
  with check (organizer_id = auth.uid() or public.is_admin());
create policy "events_delete" on public.events for delete using (organizer_id = auth.uid() or public.is_admin());

-- registrations: users see own; organizers see participants of own events; admins see all. No direct status writes.
create policy "regs_select" on public.event_registrations for select using (
  user_id = auth.uid()
  or exists (select 1 from public.events e where e.id = event_id and e.organizer_id = auth.uid())
  or public.is_admin()
);
create policy "regs_no_direct_write" on public.event_registrations for insert with check (false);
create policy "regs_no_direct_update" on public.event_registrations for update using (false);
create policy "regs_no_direct_delete" on public.event_registrations for delete using (false);

-- announcements: published event announcements readable; organizer inserts for own events
create policy "ann_select" on public.event_announcements for select using (
  exists (select 1 from public.events e where e.id = event_id and (e.status = 'published' or e.organizer_id = auth.uid() or public.is_admin()))
);
create policy "ann_insert" on public.event_announcements for insert with check (
  organizer_id = auth.uid() and exists (select 1 from public.events e where e.id = event_id and e.organizer_id = auth.uid())
);
create policy "ann_update" on public.event_announcements for update using (organizer_id = auth.uid() or public.is_admin());
create policy "ann_delete" on public.event_announcements for delete using (organizer_id = auth.uid() or public.is_admin());

-- notifications: own only
create policy "notif_select" on public.notifications for select using (user_id = auth.uid());
create policy "notif_insert" on public.notifications for insert with check (false); -- created by RPC functions only
create policy "notif_update" on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notif_delete" on public.notifications for delete using (user_id = auth.uid());

-- audit logs: admin read only
create policy "audit_select" on public.audit_logs for select using (public.is_admin());
create policy "audit_no_write" on public.audit_logs for insert with check (false);

-- Ticket codes: core gen_random_uuid() only — no extension dependency.
create or replace function public.generate_ticket_code()
returns text language sql volatile as $$
  select 'CF-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
$$;

-- ============ RPC: register_for_event ============
create or replace function public.register_for_event(p_event_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_event public.events%rowtype;
  v_existing public.event_registrations%rowtype;
  v_existing_id uuid;          -- explicit: FOUND is clobbered by later SELECTs
  v_occupied int;
  v_ticket text;
  v_pos int;
begin
  if v_user is null then return jsonb_build_object('success', false, 'message', 'Not authenticated.'); end if;

  -- Row lock serializes concurrent registrations for the same event
  select * into v_event from public.events where id = p_event_id for update;
  if not found then return jsonb_build_object('success', false, 'message', 'Event not found.'); end if;
  if v_event.status <> 'published' then return jsonb_build_object('success', false, 'message', 'Event is not open for registration (status: ' || v_event.status || ').'); end if;
  if now() < v_event.registration_opens_at then return jsonb_build_object('success', false, 'message', 'Registration has not opened yet.'); end if;
  if now() > v_event.registration_closes_at then return jsonb_build_object('success', false, 'message', 'Registration deadline has passed.'); end if;

  select * into v_existing from public.event_registrations where event_id = p_event_id and user_id = v_user;
  v_existing_id := v_existing.id;   -- NULL when this user has never registered
  if v_existing_id is not null and v_existing.status in ('confirmed','waitlisted','attended') then
    return jsonb_build_object('success', false, 'message', 'You already have an active registration for this event.', 'status', v_existing.status, 'registration_id', v_existing.id, 'ticket_code', v_existing.ticket_code);
  end if;

  select count(*) into v_occupied from public.event_registrations
    where event_id = p_event_id and status in ('confirmed','attended');

  if v_occupied < v_event.capacity then
    v_ticket := public.generate_ticket_code();
    if v_existing_id is not null then
      -- Re-registering after a cancellation: reuse the row (unique event_id+user_id).
      update public.event_registrations
         set status = 'confirmed', ticket_code = v_ticket, checked_in_at = null
       where id = v_existing_id
      returning id into v_existing_id;
    else
      insert into public.event_registrations (event_id, user_id, status, ticket_code)
      values (p_event_id, v_user, 'confirmed', v_ticket)
      returning id into v_existing_id;
    end if;
    insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
      values (v_user, 'registration_confirmed', 'event_registrations', v_existing_id, jsonb_build_object('event_id', p_event_id));
    return jsonb_build_object('success', true, 'status', 'confirmed', 'message', 'Registration confirmed. Your QR ticket is ready.', 'registration_id', v_existing_id, 'ticket_code', v_ticket);
  else
    if v_existing_id is not null then
      update public.event_registrations
         set status = 'waitlisted', ticket_code = null
       where id = v_existing_id;
    else
      insert into public.event_registrations (event_id, user_id, status)
      values (p_event_id, v_user, 'waitlisted')
      returning id into v_existing_id;
    end if;
    select count(*) into v_pos from public.event_registrations
      where event_id = p_event_id and status = 'waitlisted'
        and (created_at, id) < (select created_at, id from public.event_registrations where id = v_existing_id);
    v_pos := v_pos + 1;
    insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
      values (v_user, 'registration_waitlisted', 'event_registrations', v_existing_id, jsonb_build_object('event_id', p_event_id, 'position', v_pos));
    return jsonb_build_object('success', true, 'status', 'waitlisted', 'message', 'Event is full. You are on the waitlist.', 'registration_id', v_existing_id, 'waitlist_position', v_pos);
  end if;
end; $$;

-- ============ RPC: cancel_event_registration (atomic cancel + promotion) ============
create or replace function public.cancel_event_registration(p_registration_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_reg public.event_registrations%rowtype;
  v_next public.event_registrations%rowtype;
  v_ticket text;
begin
  if v_user is null then return jsonb_build_object('success', false, 'message', 'Not authenticated.'); end if;
  select * into v_reg from public.event_registrations where id = p_registration_id for update;
  if not found then return jsonb_build_object('success', false, 'message', 'Registration not found.'); end if;
  if v_reg.user_id <> v_user and not public.is_admin() then
    return jsonb_build_object('success', false, 'message', 'You can only cancel your own registration.');
  end if;
  if v_reg.status not in ('confirmed','waitlisted') then
    return jsonb_build_object('success', false, 'message', 'Only confirmed or waitlisted registrations can be cancelled.');
  end if;

  perform 1 from public.events where id = v_reg.event_id for update; -- lock event row
  update public.event_registrations set status = 'cancelled', ticket_code = null where id = v_reg.id;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
    values (v_user, 'registration_cancelled', 'event_registrations', v_reg.id, jsonb_build_object('event_id', v_reg.event_id, 'was', v_reg.status));

  if v_reg.status = 'confirmed' then
    select * into v_next from public.event_registrations
      where event_id = v_reg.event_id and status = 'waitlisted' order by created_at asc, id asc limit 1 for update;
    if v_next.id is not null then
      v_ticket := public.generate_ticket_code();
      update public.event_registrations set status = 'confirmed', ticket_code = v_ticket where id = v_next.id;
      insert into public.notifications (user_id, event_id, title, message)
        values (v_next.user_id, v_reg.event_id, '🎉 You were promoted!', 'A seat opened up. Your registration for this event is now confirmed and your QR ticket is ready.');
      insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
        values (v_user, 'waitlist_promoted', 'event_registrations', v_next.id, jsonb_build_object('event_id', v_reg.event_id, 'promoted_user', v_next.user_id));
      return jsonb_build_object('success', true, 'message', 'Registration cancelled. Oldest waitlisted student promoted.', 'promoted_user_id', v_next.user_id);
    end if;
  end if;
  return jsonb_build_object('success', true, 'message', 'Registration cancelled.');
end; $$;

-- ============ RPC: check_in_registration (one-time attendance) ============
create or replace function public.check_in_registration(p_event_id uuid, p_ticket_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_role text;
  v_organizer uuid;
  v_reg public.event_registrations%rowtype;
begin
  if v_user is null then return jsonb_build_object('success', false, 'message', 'Not authenticated.'); end if;
  select role into v_role from public.profiles where id = v_user;
  select organizer_id into v_organizer from public.events where id = p_event_id;
  if v_organizer is null then return jsonb_build_object('success', false, 'message', 'Event not found.'); end if;
  if v_role <> 'admin' and v_organizer <> v_user then
    return jsonb_build_object('success', false, 'message', 'Only this event organizer or an admin can record attendance.');
  end if;
  select * into v_reg from public.event_registrations where event_id = p_event_id and ticket_code = p_ticket_code;
  if not found then return jsonb_build_object('success', false, 'message', 'Invalid ticket for this event.'); end if;
  if v_reg.status = 'attended' then return jsonb_build_object('success', false, 'message', 'Ticket already used — attendance already recorded.'); end if;
  if v_reg.status <> 'confirmed' then return jsonb_build_object('success', false, 'message', 'Ticket is not valid (status: ' || v_reg.status || ').'); end if;
  update public.event_registrations set status = 'attended', checked_in_at = now() where id = v_reg.id;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
    values (v_user, 'attendance_checked_in', 'event_registrations', v_reg.id, jsonb_build_object('event_id', p_event_id, 'student', v_reg.user_id));
  return jsonb_build_object('success', true, 'message', 'Attendance recorded. Welcome!', 'student_id', v_reg.user_id);
end; $$;

-- ============ RPC: admin_set_role (protected role grant) ============
create or replace function public.admin_set_role(p_user_id uuid, p_role text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then return jsonb_build_object('success', false, 'message', 'Admin only.'); end if;
  if p_role not in ('student','organizer','admin') then return jsonb_build_object('success', false, 'message', 'Invalid role.'); end if;
  update public.profiles set role = p_role where id = p_user_id;
  if not found then return jsonb_build_object('success', false, 'message', 'User not found.'); end if;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
    values (auth.uid(), 'admin_role_changed', 'profiles', p_user_id, jsonb_build_object('new_role', p_role));
  return jsonb_build_object('success', true, 'message', 'Role updated to ' || p_role || '.');
end; $$;

-- Table privileges: authenticated can reach tables, but every row is still filtered by RLS.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on public.events to anon;
grant select on public.event_announcements to anon;
grant usage, select on all sequences in schema public to authenticated;

-- ============ RPC: publish_announcement (announcement + notification fan-out) ============
create or replace function public.publish_announcement(p_event_id uuid, p_title text, p_message text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_role text;
  v_organizer uuid;
  v_announcement uuid;
  v_count int;
begin
  if v_user is null then return jsonb_build_object('success', false, 'message', 'Not authenticated.'); end if;
  if coalesce(trim(p_title), '') = '' or coalesce(trim(p_message), '') = '' then
    return jsonb_build_object('success', false, 'message', 'Title and message are required.');
  end if;

  select organizer_id into v_organizer from public.events where id = p_event_id;
  if v_organizer is null then return jsonb_build_object('success', false, 'message', 'Event not found.'); end if;
  select role into v_role from public.profiles where id = v_user;
  if v_role <> 'admin' and v_organizer <> v_user then
    return jsonb_build_object('success', false, 'message', 'Only this event organizer or an admin can post announcements.');
  end if;

  insert into public.event_announcements (event_id, organizer_id, title, message)
  values (p_event_id, v_user, p_title, p_message)
  returning id into v_announcement;

  -- Fan out to students who still hold a seat or a waitlist place.
  insert into public.notifications (user_id, event_id, title, message)
  select r.user_id, p_event_id, '📢 ' || p_title, p_message
    from public.event_registrations r
   where r.event_id = p_event_id and r.status in ('confirmed', 'waitlisted');
  get diagnostics v_count = row_count;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user, 'announcement_published', 'event_announcements', v_announcement,
          jsonb_build_object('event_id', p_event_id, 'notified', v_count));

  return jsonb_build_object('success', true, 'message', 'Announcement published and ' || v_count || ' student(s) notified.',
                            'announcement_id', v_announcement, 'notified', v_count);
end; $$;

-- ============ RPC: mark_no_show (organizer closes out a no-show) ============
create or replace function public.mark_no_show(p_registration_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_reg public.event_registrations%rowtype;
  v_role text;
  v_organizer uuid;
begin
  if v_user is null then return jsonb_build_object('success', false, 'message', 'Not authenticated.'); end if;
  select * into v_reg from public.event_registrations where id = p_registration_id for update;
  if v_reg.id is null then return jsonb_build_object('success', false, 'message', 'Registration not found.'); end if;
  select organizer_id into v_organizer from public.events where id = v_reg.event_id;
  select role into v_role from public.profiles where id = v_user;
  if v_role <> 'admin' and v_organizer <> v_user then
    return jsonb_build_object('success', false, 'message', 'Only this event organizer or an admin can mark attendance.');
  end if;
  if v_reg.status <> 'confirmed' then
    return jsonb_build_object('success', false, 'message', 'Only confirmed registrations can be marked as no-show (current: ' || v_reg.status || ').');
  end if;

  update public.event_registrations set status = 'no_show' where id = v_reg.id;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user, 'attendance_no_show', 'event_registrations', v_reg.id,
          jsonb_build_object('event_id', v_reg.event_id, 'student', v_reg.user_id));
  return jsonb_build_object('success', true, 'message', 'Marked as no-show.');
end; $$;

-- Lock down direct execution: RPCs are the only write path for sensitive ops
revoke all on function public.register_for_event(uuid) from public;
revoke all on function public.cancel_event_registration(uuid) from public;
revoke all on function public.check_in_registration(uuid, text) from public;
revoke all on function public.admin_set_role(uuid, text) from public;
revoke all on function public.publish_announcement(uuid, text, text) from public;
revoke all on function public.mark_no_show(uuid) from public;
grant execute on function public.register_for_event(uuid) to authenticated;
grant execute on function public.cancel_event_registration(uuid) to authenticated;
grant execute on function public.check_in_registration(uuid, text) to authenticated;
grant execute on function public.admin_set_role(uuid, text) to authenticated;
grant execute on function public.publish_announcement(uuid, text, text) to authenticated;
grant execute on function public.mark_no_show(uuid) to authenticated;
