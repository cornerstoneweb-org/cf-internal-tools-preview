-- 0030: Payroll and occupancy for the four-bucket "Spent so far" view
-- (Ryan, 2026-12-01). One lump-sum payroll row (never per person) and
-- occupancy by location and category, from Finance's Fixed_Costs sheet.
--
-- Who sees it: Ryan (admin) and Chris (budgets_all) only. Nobody else,
-- not even area pastors or budget owners.
create table public.budget_fixed_costs (
  bucket        text not null check (bucket in ('payroll', 'occupancy')),
  location_code text not null,
  location_name text not null,
  category      text not null,
  annual        numeric(14,2) not null,
  monthly       numeric(14,2)[] not null check (cardinality(monthly) = 12),  -- plan, Sep to Aug
  actual        numeric(14,2)[] not null check (cardinality(actual) = 12),   -- closed months only
  note          text,
  primary key (bucket, location_code, category)
);
alter table public.budget_fixed_costs enable row level security;
revoke all on public.budget_fixed_costs from public, anon, authenticated;
grant select on public.budget_fixed_costs to authenticated;

create policy "Ryan and Chris only"
  on public.budget_fixed_costs for select to authenticated
  using (private.has_role('admin') or private.has_role('budgets_all'));

-- Replace in full on each export (never append). Run as the database owner.
-- p = [[bucket, location_code, location_name, category, annual, [12 plan], [12 actual], note], ...]
create function private.fixed_costs_replace(p jsonb)
returns jsonb language plpgsql set search_path = ''
as $$
begin
  delete from public.budget_fixed_costs where true;
  insert into public.budget_fixed_costs (bucket, location_code, location_name, category, annual, monthly, actual, note)
  select r ->> 0, r ->> 1, r ->> 2, r ->> 3, (r ->> 4)::numeric,
    array(select coalesce(x::numeric, 0) from jsonb_array_elements_text(r -> 5) x),
    array(select coalesce(x::numeric, 0) from jsonb_array_elements_text(r -> 6) x),
    nullif(r ->> 7, '')
  from jsonb_array_elements(p) r;
  return (select jsonb_object_agg(bucket, jsonb_build_object('rows', n, 'annual', a, 'actual', t))
    from (select bucket, count(*) n, sum(annual) a,
            sum((select sum(v) from unnest(actual) v)) t
          from public.budget_fixed_costs group by bucket) s);
end;
$$;
revoke all on function private.fixed_costs_replace(jsonb) from public, anon, authenticated;
