-- Read-only preflight for migration 004_authorization_privacy.sql.
-- Run against the intended Supabase project in Dashboard > SQL Editor.
-- This file contains SELECT statements only; it does not apply migrations or
-- change roles, grants, policies, data, or project settings.

-- Effective row-security policies and RLS flags for the tables changed by 004.
select
  n.nspname as schema_name,
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as rls_forced,
  p.policyname,
  p.permissive as policy_mode,
  p.roles,
  p.cmd as command,
  p.qual as using_expression,
  p.with_check as with_check_expression
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
left join pg_policies p
  on p.schemaname = n.nspname
 and p.tablename = c.relname
where n.nspname = 'public'
  and c.relkind = 'r'
  and c.relname in ('profiles', 'events', 'event_registrations', 'event_announcements')
order by c.relname, p.policyname;

-- Function ownership, SECURITY DEFINER/search_path settings, raw ACL entries,
-- and effective EXECUTE privileges for anon and authenticated. The LEFT JOIN
-- returns a NOT FOUND row if the function is not present on this project.
with target_function as (
  select
    'public'::name as schema_name,
    'get_event_participants'::name as function_name,
    'public.get_event_participants(uuid)'::text as expected_signature,
    1::smallint as argument_count,
    'uuid'::regtype as argument_type
)
select
  case when p.oid is null then 'NOT FOUND' else 'FOUND' end as lookup_status,
  target_function.expected_signature as function_signature,
  pg_get_userbyid(p.proowner) as function_owner,
  p.prosecdef as security_definer,
  p.proconfig as function_settings,
  coalesce(acl.entries, '') as explicit_acl_entries,
  case when p.oid is null then null
       else has_function_privilege('anon', p.oid, 'EXECUTE')
  end as anon_can_execute,
  case when p.oid is null then null
       else has_function_privilege('authenticated', p.oid, 'EXECUTE')
  end as authenticated_can_execute
from target_function
left join pg_namespace n on n.nspname = target_function.schema_name
left join pg_proc p
  on p.pronamespace = n.oid
 and p.proname = target_function.function_name
 and p.pronargs = target_function.argument_count
 and p.proargtypes[0] = target_function.argument_type
left join lateral (
  select string_agg(
    case when a.grantee = 0 then 'PUBLIC' else gr.rolname end
      || ' ' || a.privilege_type
      || case when a.is_grantable then ' WITH GRANT OPTION' else '' end,
    ', ' order by a.grantee, a.privilege_type
  ) as entries
  from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
  left join pg_roles gr on gr.oid = a.grantee
) acl on p.oid is not null;
