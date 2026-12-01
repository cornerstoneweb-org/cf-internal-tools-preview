-- 0016: The facilities team list for the Facilities page (Assigned to, and
-- names in History). Returns the work email, display name and role of each
-- person with the facilities role, to signed-in CF staff only. The emails
-- are work addresses staff can already see in the directory. Nothing for
-- anon. Applied 2026-11-30 via the MCP connector with Ryan's OK.

create or replace function public.facilities_team()
returns table (email text, name text, role text)
language sql stable security definer set search_path = ''
as $$
  select a.email,
         coalesce(
           (select coalesce(nullif(s.preferred_name, ''), s.first_name) || ' ' || s.last_name
              from public.staff_directory s
             where lower(s.email) = a.email
             order by s.active desc
             limit 1),
           a.email),
         a.role
    from private.app_roles a
   where public.is_cf_staff() and a.role = 'facilities'
   order by 2;
$$;
revoke all on function public.facilities_team() from public, anon;
grant execute on function public.facilities_team() to authenticated;
