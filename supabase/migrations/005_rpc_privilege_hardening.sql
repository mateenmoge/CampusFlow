-- CampusFlow 005 — remove anonymous execution from authenticated-only RPCs.
-- This migration changes only direct anon grants. Authenticated and any
-- existing service_role privileges are intentionally left untouched.

revoke execute on function public.admin_set_role(uuid, text) from anon;
revoke execute on function public.register_for_event(uuid) from anon;
revoke execute on function public.cancel_event_registration(uuid) from anon;
revoke execute on function public.check_in_registration(uuid, text) from anon;
revoke execute on function public.publish_announcement(uuid, text, text) from anon;
revoke execute on function public.mark_no_show(uuid) from anon;
