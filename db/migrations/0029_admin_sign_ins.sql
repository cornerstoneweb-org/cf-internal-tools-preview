-- 0029: Staff sign-ins list for admins (Ryan, 2026-12-01).
--
-- One read-only function, no new table and no visit history. Supabase Auth
-- already keeps each person's first and most recent sign-in in auth.users;
-- this hands those two times to admins only, next to the active roster so
-- staff who have never signed in show up too.
--
-- Who can see it: the database decides, not the page. Anyone without the
-- admin role (private.has_role, which also requires a signed-in CF staff
-- token) gets zero rows. anon cannot call it at all.

create or replace function public.admin_sign_ins()
returns table (
  email          text,
  first_name     text,
  last_name      text,
  in_roster      boolean,
  first_sign_in  timestamptz,
  last_sign_in   timestamptz
)
language sql stable security definer set search_path = ''
as $$
  with signed as (
    select lower(u.email) as email, u.created_at, u.last_sign_in_at
    from auth.users u
    where u.email ilike '%@cornerstoneweb.org'
  ),
  roster as (
    select lower(s.email) as email,
           coalesce(nullif(s.preferred_name, ''), s.first_name) as first_name,
           s.last_name
    from public.staff_directory s
    where s.active
  )
  select coalesce(r.email, g.email), r.first_name, r.last_name,
         r.email is not null, g.created_at, g.last_sign_in_at
  from roster r
  full join signed g on g.email = r.email
  where private.has_role('admin');
$$;

revoke all on function public.admin_sign_ins() from public, anon;
grant execute on function public.admin_sign_ins() to authenticated;
