-- CampusFlow seed data — 5 fictional demo events.
--
-- Prerequisite: sign up the demo organizer account in the app first, then run
-- this script. It finds that profile by email, so no UUID editing is needed.
--   1. Sign up  organizer@demo.test  in the running app
--   2. Run this script in the Supabase SQL Editor
--
-- Idempotent: re-running updates the demo events instead of duplicating them.
-- All dates are relative, so the demo never goes stale.

do $$
declare
  v_organizer uuid;
  v_email text := 'organizer@demo.test';   -- <-- change to your organizer's email
begin
  select id into v_organizer from public.profiles where email = v_email;

  if v_organizer is null then
    raise exception 'No profile found for %. Sign that user up in the app first.', v_email;
  end if;

  -- The organizer must own the events; promote the account if it is still a student.
  update public.profiles set role = 'organizer' where id = v_organizer and role = 'student';

  if exists (select 1 from public.events
              where organizer_id = v_organizer and title = 'AI and Machine Learning Workshop') then
    raise notice 'Demo events already seeded for %; nothing to do.', v_email;
    return;
  end if;

  insert into public.events (organizer_id, title, description, category, venue, start_at, end_at,
                             registration_opens_at, registration_closes_at, capacity, status)
  values
    (v_organizer, 'AI and Machine Learning Workshop',
     'Hands-on workshop covering model training, evaluation and deployment. Bring a laptop. (Demo event — fictional.)',
     'Workshop', 'Seminar Hall A, Academic Block 2',
     now() + interval '7 days', now() + interval '7 days 3 hours',
     now() - interval '1 day', now() + interval '5 days', 50, 'published'),

    (v_organizer, 'Inter-Department Debate Competition',
     'Team debate across departments on technology and policy. Registration is per participant. (Demo event — fictional.)',
     'Cultural', 'Main Auditorium',
     now() + interval '10 days', now() + interval '10 days 4 hours',
     now() - interval '1 day', now() + interval '8 days', 4, 'published'),

    (v_organizer, 'Robotics Innovation Challenge',
     'Build and demo a working prototype in 24 hours. Small venue, limited seats — a good waitlist demo. (Demo event — fictional.)',
     'Technical', 'Innovation Lab, Ground Floor',
     now() + interval '14 days', now() + interval '15 days',
     now() - interval '1 day', now() + interval '12 days', 2, 'published'),

    (v_organizer, 'Campus Coding Competition',
     'Individual competitive programming contest with three difficulty tiers. (Demo event — fictional.)',
     'Technical', 'Computer Lab 3',
     now() + interval '5 days', now() + interval '5 days 3 hours',
     now() - interval '2 days', now() + interval '4 days', 60, 'published'),

    (v_organizer, 'Entrepreneurship Meetup',
     'Founders and students discuss building startups on campus. Open networking. (Demo event — fictional.)',
     'Workshop', 'Incubation Centre',
     now() + interval '20 days', now() + interval '20 days 2 hours',
     now() - interval '1 day', now() + interval '18 days', 100, 'published');

  raise notice 'Seeded 5 demo events for organizer %', v_email;
end $$;

-- Note: three events above have small capacities (4, 2) so the waitlist and
-- auto-promotion flow can be demonstrated live in under a minute.
