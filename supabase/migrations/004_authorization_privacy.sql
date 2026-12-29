-- CampusFlow 004 — enforce event roles and scope profile access.
-- Existing migrations are immutable; apply this migration after 003_realtime.sql.

-- Profiles are private by default. Administrators retain the existing user
-- management workflow; users can read their own complete profile.
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles for select using (
  id = auth.uid() or public.is_admin()
);

-- A profile that was demoted cannot keep managing events through ownership.
drop policy if exists "events_select" on public.events;
create policy "events_select" on public.events for select using (
  status = 'published'
  or public.is_admin()
  or (
    organizer_id = auth.uid()
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'organizer')
  )
);

drop policy if exists "events_insert" on public.events;
create policy "events_insert" on public.events for insert with check (
  organizer_id = auth.uid()
  and (
    public.is_admin()
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'organizer')
  )
);

drop policy if exists "events_update" on public.events;
create policy "events_update" on public.events for update
  using (
    public.is_admin()
    or (
      organizer_id = auth.uid()
      and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'organizer')
    )
  )
  with check (
    public.is_admin()
    or (
      organizer_id = auth.uid()
      and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'organizer')
    )
  );

drop policy if exists "events_delete" on public.events;
create policy "events_delete" on public.events for delete using (
  public.is_admin()
  or (
    organizer_id = auth.uid()
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'organizer')
  )
);

-- Event registration details are available to students for themselves,
-- administrators, and the current organizer of that event.
drop policy if exists "regs_select" on public.event_registrations;
create policy "regs_select" on public.event_registrations for select using (
  user_id = auth.uid()
  or public.is_admin()
  or exists (
    select 1
      from public.events e
      join public.profiles actor on actor.id = auth.uid()
     where e.id = event_id
       and e.organizer_id = auth.uid()
       and actor.role = 'organizer'
  )
);

-- Keep the direct announcement table path consistent with event role checks.
drop policy if exists "ann_insert" on public.event_announcements;
create policy "ann_insert" on public.event_announcements for insert with check (
  organizer_id = auth.uid()
  and exists (
    select 1 from public.events e
     where e.id = event_id
       and e.organizer_id = auth.uid()
       and (
         public.is_admin()
         or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'organizer')
       )
  )
);

drop policy if exists "ann_update" on public.event_announcements;
create policy "ann_update" on public.event_announcements for update
  using (
    public.is_admin()
    or (
      organizer_id = auth.uid()
      and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'organizer')
      and exists (select 1 from public.events e where e.id = event_id and e.organizer_id = auth.uid())
    )
  )
  with check (
    public.is_admin()
    or (
      organizer_id = auth.uid()
      and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'organizer')
      and exists (select 1 from public.events e where e.id = event_id and e.organizer_id = auth.uid())
    )
  );

drop policy if exists "ann_delete" on public.event_announcements;
create policy "ann_delete" on public.event_announcements for delete using (
  public.is_admin()
  or (
    organizer_id = auth.uid()
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'organizer')
    and exists (select 1 from public.events e where e.id = event_id and e.organizer_id = auth.uid())
  )
);

-- The aggregate RPC must enforce the same event visibility as its table policy.
create or replace function public.event_seat_counts_for(p_event_ids uuid[])
returns table (event_id uuid, occupied int, waitlisted int)
language sql stable security definer set search_path = public as $$
  select e.id,
         (count(r.id) filter (where r.status in ('confirmed', 'attended')))::int,
         (count(r.id) filter (where r.status = 'waitlisted'))::int
    from public.events e
    left join public.event_registrations r on r.event_id = e.id
   where e.id = any(p_event_ids)
     and (
       e.status = 'published'
       or public.is_admin()
       or (
         e.organizer_id = auth.uid()
         and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'organizer')
       )
     )
   group by e.id;
$$;

-- Return participant details only to the event's current organizer or an admin.
-- Email is intentionally not exposed through general profile reads.
-- Empty search_path prevents object shadowing; application objects are schema-qualified.
create or replace function public.get_event_participants(p_event_id uuid)
returns table (
  id uuid,
  event_id uuid,
  user_id uuid,
  status text,
  ticket_code text,
  created_at timestamptz,
  checked_in_at timestamptz,
  updated_at timestamptz,
  user_name text,
  user_email text
)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_role text;
  v_organizer uuid;
begin
  if v_user is null then
    raise exception 'Not authenticated.';
  end if;

  select p.role into v_role from public.profiles p where p.id = v_user;
  select e.organizer_id into v_organizer from public.events e where e.id = p_event_id;
  if v_organizer is null then
    raise exception 'Event not found.';
  end if;
  if v_role is distinct from 'admin'
     and (v_role is distinct from 'organizer' or v_organizer is distinct from v_user) then
    raise exception 'Only this event organizer or an admin can view participants.';
  end if;

  return query
    select r.id, r.event_id, r.user_id, r.status, r.ticket_code,
           r.created_at, r.checked_in_at, r.updated_at, p.full_name, p.email
      from public.event_registrations r
      join public.profiles p on p.id = r.user_id
     where r.event_id = p_event_id
     order by r.created_at;
end;
$$;

revoke execute on function public.get_event_participants(uuid) from public;
revoke execute on function public.get_event_participants(uuid) from anon;
grant execute on function public.get_event_participants(uuid) to authenticated;

-- SECURITY DEFINER event actions must independently enforce the actor's role.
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
  if v_role is distinct from 'admin'
     and (v_role is distinct from 'organizer' or v_organizer is distinct from v_user) then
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
  if v_role is distinct from 'admin'
     and (v_role is distinct from 'organizer' or v_organizer is distinct from v_user) then
    return jsonb_build_object('success', false, 'message', 'Only this event organizer or an admin can post announcements.');
  end if;

  insert into public.event_announcements (event_id, organizer_id, title, message)
  values (p_event_id, v_user, p_title, p_message)
  returning id into v_announcement;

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
  if v_role is distinct from 'admin'
     and (v_role is distinct from 'organizer' or v_organizer is distinct from v_user) then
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
