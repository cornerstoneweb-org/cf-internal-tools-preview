-- 0031: Named exceptions to "Ryan and Chris only" budgets (Ryan, 2026-12-02).
-- A row here lets one person see one ryan_chris budget (Dennis: Central
-- Services IT). It never opens the rest of Central or Online, and it is
-- re-applied after every budget load, the same way holds are.
create table private.budget_access_grants (
  email       text not null check (email = lower(email)),
  budget_id   text not null,
  access_type text not null check (access_type in ('owner', 'supervisor', 'viewer')),
  primary key (email, budget_id)
);
alter table private.budget_access_grants enable row level security;
revoke all on private.budget_access_grants from public, anon, authenticated;

-- The grant row itself was added through the Supabase connector with Ryan's
-- OK on Dec 2, the same way app_roles rows are handled, so no emails sit in
-- this public file.

create or replace function private.can_see_budget(b text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.is_cf_staff() and (
    private.has_role('admin')
    or exists (select 1 from public.budgets x where x.budget_id = b and x.visibility = 'ryan_chris')
       and (private.has_role('budgets_all') or exists (
         select 1 from private.budget_access_grants g
         where g.budget_id = b and g.email = lower(auth.jwt() ->> 'email')))
    or exists (
      select 1 from public.budget_access a
      join public.budgets x on x.budget_id = a.budget_id and x.visibility = 'all'
      where a.budget_id = b and a.email = lower(auth.jwt() ->> 'email')
    )
  );
$$;

-- budget_replace: add the grants back after each load, right before holds.
do $do$
declare def text := pg_get_functiondef('private.budget_replace(jsonb)'::regprocedure);
begin
  if position('-- Holds:' in def) = 0 then raise exception 'budget_replace changed; update 0031'; end if;
  execute replace(def, '  -- Holds:', $ins$  -- Grants: named exceptions on ryan_chris budgets (0031), kept across loads.
  insert into public.budget_access (email, budget_id, access_type)
  select g.email, g.budget_id, g.access_type
  from private.budget_access_grants g
  join public.budgets b on b.budget_id = g.budget_id
  on conflict (email, budget_id) do update set access_type = excluded.access_type;

  -- Holds:$ins$);
end;
$do$;

-- Apply now, without waiting for the next load.
insert into public.budget_access (email, budget_id, access_type)
select g.email, g.budget_id, g.access_type
from private.budget_access_grants g
join public.budgets b on b.budget_id = g.budget_id
on conflict (email, budget_id) do update set access_type = excluded.access_type;
