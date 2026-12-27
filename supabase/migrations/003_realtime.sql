-- CampusFlow 003 — realtime notifications
--
-- Notifications were only visible after a navigation or reload. During the
-- waitlist-promotion demo that reads as "the notification didn't arrive".
-- Adding the table to the realtime publication lets the open page receive inserts.
-- RLS still applies to realtime: a user only receives rows they may select.

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime'
       and schemaname = 'public'
       and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

-- Realtime needs the full row to evaluate RLS on UPDATE/DELETE.
alter table public.notifications replica identity full;
