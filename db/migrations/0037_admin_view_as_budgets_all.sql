-- 0037: "View as" Chris shows his scoreboard (Ryan, 2026-12-07).
-- View as is an on-screen preview for an admin; the database still sees the
-- admin. The Budget page hides the "every dollar" scoreboard in View as
-- because those rows are the admin's own. For a person who has the
-- budgets_all role, the scoreboard rows are exactly the same as the admin's,
-- so it is safe to show them. The page can't read another person's roles,
-- so this answers one yes/no question, and only for an admin:
-- "does this email have budgets_all?" Anyone else always gets false.
-- No email lives in this public file.
create or replace function public.admin_view_has_budgets_all(target_email text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select private.has_role('admin') and exists (
    select 1 from private.app_roles a
     where a.role = 'budgets_all' and lower(a.email) = lower(target_email));
$$;
revoke all on function public.admin_view_has_budgets_all(text) from public, anon;
grant execute on function public.admin_view_has_budgets_all(text) to authenticated;
