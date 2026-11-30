-- 0015: Facilities Requests status and priority lists (Ryan, 2026-11-30).
-- Adds a "waiting" status (stuck on parts, a vendor or an approval) and
-- renames the priorities to urgent / high / normal / low. The tables are
-- empty, so no existing rows need mapping. NOT YET APPLIED: needs Ryan's OK,
-- apply when Facilities is wired to the real tables.
alter table public.facility_requests drop constraint facility_requests_status_check;
alter table public.facility_requests add constraint facility_requests_status_check
  check (status in ('new','progress','waiting','done'));
alter table public.facility_requests drop constraint facility_requests_priority_check;
alter table public.facility_requests add constraint facility_requests_priority_check
  check (priority in ('urgent','high','normal','low'));
