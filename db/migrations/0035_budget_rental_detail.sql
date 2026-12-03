-- 0035: Rental income by renter, closed months only (Finance's Rental_Detail
-- sheet, Ryan 2026-12-01). The detail behind the 4500 Rental Income row, so an
-- area pastor can see which renter was billed less than expected.
--
-- Who sees it: the same people who see that location's campus income
-- (supervisors there, Chris via budgets_all, Ryan as admin). Budget owners and
-- viewers do not. A renter who is a person shows as "Private rental", never a
-- name; Finance does that before the file reaches us.
create table public.budget_rental_detail (
  location_code text not null,
  location_name text not null,
  month         text not null check (month ~ '^\d{4}-\d{2}$'),
  renter        text not null,
  expected      numeric(14,2),            -- blank when Finance can't tell
  received      numeric(14,2) not null,   -- posted to 4500 (billed, not cash)
  note          text,
  primary key (location_code, month, renter)
);
alter table public.budget_rental_detail enable row level security;
revoke all on public.budget_rental_detail from public, anon, authenticated;
grant select on public.budget_rental_detail to authenticated;

create policy "Supervisors of that location and admins"
  on public.budget_rental_detail for select to authenticated
  using (private.can_see_campus_income(location_code));

-- Replace in full on each export (never append). Run as the database owner.
-- p = [[location_code, location_name, month, renter, expected, received, note], ...]
create function private.rental_detail_replace(p jsonb)
returns jsonb language plpgsql set search_path = ''
as $$
begin
  delete from public.budget_rental_detail where true;
  insert into public.budget_rental_detail (location_code, location_name, month, renter, expected, received, note)
  select r ->> 0, r ->> 1, r ->> 2, r ->> 3, nullif(r ->> 4, '')::numeric,
    (r ->> 5)::numeric, nullif(r ->> 6, '')
  from jsonb_array_elements(p) r;
  return (select jsonb_object_agg(location_code || ' ' || month, jsonb_build_object('rows', n, 'received', t))
    from (select location_code, month, count(*) n, sum(received) t
          from public.budget_rental_detail group by location_code, month) s);
end;
$$;
revoke all on function private.rental_detail_replace(jsonb) from public, anon, authenticated;
