-- 0032: Fixed_Costs carries five buckets (Finance, Dec 3): spending no budget
-- covers (area_operating, central_operating), payroll, occupancy, and
-- capital_debt (capital projects and loan principal, shown apart).
alter table public.budget_fixed_costs drop constraint budget_fixed_costs_bucket_check;
alter table public.budget_fixed_costs add constraint budget_fixed_costs_bucket_check
  check (bucket in ('area_operating', 'central_operating', 'payroll', 'occupancy', 'capital_debt'));
