-- 0032: IT area requests (Ryan, 2026-12-02). The IT team ticks one or more
-- areas (or Everyone) on a request, like "Wi-Fi is down", and it shows in
-- the list of every staff member at that area, read-only, with its public
-- notes. Data classification: staff-only. Photos stay requester + IT only.
--
-- Who can do what (adds to 0027)
--   Not signed in / non-CF : nothing
--   CF staff               : also see area requests for their home area
--                            (staff_directory.campus_code) or for Everyone,
--                            and the non-private notes on them; no edits
--   IT team, admin         : set or clear the areas
--
-- Applied 2026-12-02 via the MCP connector with Ryan's OK. Tested in a
-- rolled-back transaction: LV staff see an LV area request and its public
-- notes only; BW and SRV staff don't; All reaches SRV; staff can't change
-- the areas; non-CF accounts and anon get nothing.
--
-- Area ids match tools/it/config.js: livermore, brentwood, walnut-creek,
-- central (Central Services), plus 'all' for Everyone.

alter table public.it_requests add column area_campuses text[]
  check (area_campuses is null
         or (cardinality(area_campuses) between 1 and 5
             and area_campuses <@ array['livermore','brentwood','walnut-creek','central','all']));

-- The signed-in person's IT area, from the staff directory.
create or replace function private.my_it_area()
returns text language sql stable security definer set search_path = ''
as $$
  select case s.campus_code when 'LV' then 'livermore' when 'BW' then 'brentwood'
                            when 'WC' then 'walnut-creek' when 'CS' then 'central' end
    from public.staff_directory s
   where lower(s.email) = lower(auth.jwt() ->> 'email')
   order by s.active desc
   limit 1;
$$;

-- True when this request is an area request the signed-in person's area gets.
create or replace function private.sees_it_area_request(rid bigint)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.is_cf_staff() and exists (
    select 1 from public.it_requests r
     where r.id = rid and r.area_campuses is not null
       and ('all' = any(r.area_campuses) or private.my_it_area() = any(r.area_campuses)));
$$;

-- Only the IT team and admin can set the areas.
create or replace function private.it_requests_area_guard()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if not private.it_access() then
    new.area_campuses := case when tg_op = 'INSERT' then null else old.area_campuses end;
  end if;
  if new.area_campuses is not null and cardinality(new.area_campuses) = 0 then
    new.area_campuses := null;
  end if;
  return new;
end;
$$;

-- History line when the areas change (the page words it).
create or replace function private.it_requests_area_log()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.area_campuses is distinct from old.area_campuses then
    insert into public.it_updates (request_id, kind, body, internal)
    values (new.id, 'edit', json_build_object('field', 'areas',
            'from', coalesce(old.area_campuses, '{}'), 'to', coalesce(new.area_campuses, '{}'))::text, false);
  end if;
  return new;
end;
$$;

create trigger it_requests_area_bi before insert on public.it_requests
  for each row execute function private.it_requests_area_guard();
create trigger it_requests_area_bu before update on public.it_requests
  for each row execute function private.it_requests_area_guard();
create trigger it_requests_area_au after update of area_campuses on public.it_requests
  for each row execute function private.it_requests_area_log();

create policy "Staff see IT area requests for their area"
  on public.it_requests for select to authenticated
  using ((select public.is_cf_staff()) and area_campuses is not null
         and ('all' = any(area_campuses) or (select private.my_it_area()) = any(area_campuses)));

create policy "Staff see public notes on IT area requests for their area"
  on public.it_updates for select to authenticated
  using (not internal and private.sees_it_area_request(request_id));

revoke all on function private.my_it_area(), private.sees_it_area_request(bigint),
  private.it_requests_area_guard(), private.it_requests_area_log() from public, anon;
grant execute on function private.my_it_area(), private.sees_it_area_request(bigint),
  private.it_requests_area_guard(), private.it_requests_area_log() to authenticated, service_role;
