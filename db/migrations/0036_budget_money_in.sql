-- 0036: Money in ties to the QuickBooks P&L (Finance, Dec 3 2026).
--
-- 1. budget_transactions.counted_in_campus_income: a 4000/4500 gift posted on
--    a ministry class. It shows on that ministry's page, but it is already
--    inside Campus_Income, so the "every dollar" money in skips it.
--    The export marks these rows with kind code 'c' (income, counted).
-- 2. budget_other_income: P&L income that Campus_Income and the budgets don't
--    carry (interest, investment gains, gains on asset sales). Org-wide totals
--    only. Ryan (admin) and Chris (budgets_all) only, like budget_fixed_costs.
alter table public.budget_transactions
  add column counted_in_campus_income boolean not null default false;

-- Backfill the rows already loaded (checked against the Dec 3 file: the only
-- 'yes' rows are 4000/4500 income on ministry classes).
update public.budget_transactions set counted_in_campus_income = true
where kind = 'income' and account_code in ('4000', '4500') and coalesce(posted_account, account_code) in ('4000', '4500');

-- Teach budget_replace the 'c' kind code.
do $$
declare d text;
begin
  d := pg_get_functiondef('private.budget_replace(jsonb)'::regprocedure);
  if position('counted_in_campus_income' in d) = 0 then
    d := replace(d, 'pending_review)', 'pending_review, counted_in_campus_income)');
    d := replace(d, 'when ''i'' then ''income''', 'when ''i'' then ''income'' when ''c'' then ''income''');
    d := replace(d, '(r ->> 10) = ''1''', '(r ->> 10) = ''1'', (r ->> 6) = ''c''');
    execute d;
  end if;
end $$;

create table public.budget_other_income (
  location_code text not null,
  location_name text not null,
  account_code  text not null,
  account_name  text not null,
  annual        numeric(14,2) not null,
  monthly       numeric(14,2)[] not null check (cardinality(monthly) = 12),  -- plan, Sep to Aug
  actual        numeric(14,2)[] not null check (cardinality(actual) = 12),   -- closed months only
  note          text,
  primary key (location_code, account_code)
);
alter table public.budget_other_income enable row level security;
revoke all on public.budget_other_income from public, anon, authenticated;
grant select on public.budget_other_income to authenticated;

create policy "Ryan and Chris only"
  on public.budget_other_income for select to authenticated
  using (private.has_role('admin') or private.has_role('budgets_all'));

-- Replace in full on each export. Run as the database owner.
-- p = [[location_code, location_name, account_code, account_name, annual, [12 plan], [12 actual], note], ...]
create function private.other_income_replace(p jsonb)
returns jsonb language plpgsql set search_path = ''
as $$
begin
  delete from public.budget_other_income where true;
  insert into public.budget_other_income (location_code, location_name, account_code, account_name, annual, monthly, actual, note)
  select r ->> 0, r ->> 1, r ->> 2, r ->> 3, (r ->> 4)::numeric,
    array(select coalesce(x::numeric, 0) from jsonb_array_elements_text(r -> 5) x),
    array(select coalesce(x::numeric, 0) from jsonb_array_elements_text(r -> 6) x),
    nullif(r ->> 7, '')
  from jsonb_array_elements(p) r;
  return (select jsonb_build_object('rows', count(*), 'annual', sum(annual),
    'actual', sum((select sum(v) from unnest(actual) v))) from public.budget_other_income);
end;
$$;
revoke all on function private.other_income_replace(jsonb) from public, anon, authenticated;
