-- 0033: Facilities area requests (Ryan, 2026-12-02), the same as IT's 0032.
-- The facilities team ticks one or more campuses (or Everyone) on a request,
-- like "Power is out", and it shows in the list of every staff member at
-- that campus, read-only, with its public notes. Staff-only data. Photos
-- stay requester + team only.
--
--   CF staff          : also see area requests for their home campus
--                       (staff_directory.campus_code, via private.my_it_area()
--                       from 0032) or for Everyone, and their public notes
--   Facilities, admin : set or clear the campuses
--
-- Campus ids match tools/facilities/config.js: livermore, brentwood,
-- walnut-creek, plus 'all' for Everyone.
--
-- Keys requests can never be area requests: area staff read the whole row
-- through the API, which would include keys_who and keys_where (who gets a
-- key and to what). So area_campuses must stay null when type = 'keys'
-- (types from 0005: 'repair', 'keys').

alter table public.facility_requests add column area_campuses text[]
  check (area_campuses is null
         or (cardinality(area_campuses) between 1 and 4
             and area_campuses <@ array['livermore','brentwood','walnut-creek','all']));
alter table public.facility_requests add constraint facility_requests_area_not_keys
  check (area_campuses is null or type <> 'keys');

create or replace function private.sees_facility_area_request(rid bigint)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.is_cf_staff() and exists (
    select 1 from public.facility_requests r
     where r.id = rid and r.area_campuses is not null
       and ('all' = any(r.area_campuses) or private.my_it_area() = any(r.area_campuses)));
$$;

create or replace function private.facility_requests_area_guard()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if not private.facilities_access() then
    new.area_campuses := case when tg_op = 'INSERT' then null else old.area_campuses end;
  end if;
  if new.area_campuses is not null and cardinality(new.area_campuses) = 0 then
    new.area_campuses := null;
  end if;
  return new;
end;
$$;

create or replace function private.facility_requests_area_log()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.area_campuses is distinct from old.area_campuses then
    insert into public.facility_updates (request_id, kind, body, internal)
    values (new.id, 'edit', json_build_object('field', 'areas',
            'from', coalesce(old.area_campuses, '{}'), 'to', coalesce(new.area_campuses, '{}'))::text, false);
  end if;
  return new;
end;
$$;

create trigger facility_requests_area_bi before insert on public.facility_requests
  for each row execute function private.facility_requests_area_guard();
create trigger facility_requests_area_bu before update on public.facility_requests
  for each row execute function private.facility_requests_area_guard();
create trigger facility_requests_area_au after update of area_campuses on public.facility_requests
  for each row execute function private.facility_requests_area_log();

create policy "Staff see facility area requests for their campus"
  on public.facility_requests for select to authenticated
  using ((select public.is_cf_staff()) and area_campuses is not null
         and ('all' = any(area_campuses) or (select private.my_it_area()) = any(area_campuses)));

create policy "Staff see public notes on facility area requests for their campus"
  on public.facility_updates for select to authenticated
  using (not internal and private.sees_facility_area_request(request_id));

revoke all on function private.sees_facility_area_request(bigint),
  private.facility_requests_area_guard(), private.facility_requests_area_log() from public, anon;
grant execute on function private.sees_facility_area_request(bigint),
  private.facility_requests_area_guard(), private.facility_requests_area_log() to authenticated, service_role;
