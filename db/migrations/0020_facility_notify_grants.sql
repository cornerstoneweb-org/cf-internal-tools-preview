-- 0020: Grants the Teams card function needs (found 2026-11-30 when the
-- first real request didn't post). The function runs as service_role, which
-- had no grant on facility_requests (0005 revoked everything and granted
-- only to authenticated) and no use of schema private, where the table's
-- triggers live. service_role already bypasses RLS; this only lets it run.
-- Applied 2026-11-30 via the MCP connector (as 0020 and 0020b).
grant select, update on public.facility_requests to service_role;
grant usage on schema private to service_role;
grant execute on all functions in schema private to service_role;
