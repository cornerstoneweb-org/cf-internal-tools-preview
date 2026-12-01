-- 0023: The facilities team and admin can delete notes on a request
-- (Ryan, 2026-11-30). Only notes (kind = 'comment'); the change history
-- rows the database writes can never be deleted. Requesters can't delete.
-- Applied 2026-11-30 via the MCP connector with Ryan's OK.
grant delete on public.facility_updates to authenticated;
create policy "Team can delete notes"
  on public.facility_updates for delete to authenticated
  using (kind = 'comment' and (select private.facilities_access()));
