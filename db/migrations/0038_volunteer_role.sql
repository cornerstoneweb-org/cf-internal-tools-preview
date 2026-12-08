-- 0038: 'volunteer' role for the Staff Hub volunteer view (Ryan, 2026-12-08).
--
-- NOT APPLIED YET. Preview and live share one Supabase project, so applying
-- this is a live change. Sheldon applies it through the connector after
-- Ryan says "ship it".
--
-- Volunteer staff sign in with CF Microsoft accounts. With this role, the
-- Staff Hub page hides pay, benefits, the Employee Handbook, labor notices,
-- OnePoint and Ramp (tools/staff-hub, content.js audience: "staff"). That is
-- a page-level hide only. A database rule for the handbook text comes later.
--
-- This migration only widens the allowed values. It adds no people: a
-- volunteer is added later as a row in private.app_roles (email, 'volunteer')
-- through the connector, never in this public file. my_roles() and
-- has_role() from 0005 already work for any role.
--
-- Last change to this constraint: 0027 (added 'it').

alter table private.app_roles drop constraint if exists app_roles_role_check;
alter table private.app_roles add constraint app_roles_role_check
  check (role in ('facilities','it','admin','budgets_all','volunteer'));
