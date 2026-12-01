-- 0022: Archive a facilities request (Ryan, 2026-11-30). Archived means "no
-- longer needed": kept on record, separate from Done, never deleted. The
-- person who sent it can archive or restore it while it isn't Done (their
-- 0017 policy already limits them to their own open requests); the
-- facilities team and admin can archive or restore any request. The
-- database sets who archived it and when, and History records it.
-- Applied 2026-11-30 via the MCP connector with Ryan's OK.

alter table public.facility_requests
  add column archived_at timestamptz,
  add column archived_by text;

create or replace function private.facility_requests_archive_stamp()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.archived_at := null;
    new.archived_by := null;
  elsif new.archived_at is not null and old.archived_at is null then
    new.archived_at := now();
    new.archived_by := private.display_name();
  elsif new.archived_at is null then
    new.archived_by := null;
  else
    new.archived_at := old.archived_at;
    new.archived_by := old.archived_by;
  end if;
  return new;
end;
$$;
revoke all on function private.facility_requests_archive_stamp() from public, anon;
grant execute on function private.facility_requests_archive_stamp() to authenticated, service_role;
create trigger facility_requests_archive_stamp before insert or update on public.facility_requests
  for each row execute function private.facility_requests_archive_stamp();

create or replace function private.facility_requests_log_archive()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if (new.archived_at is null) is distinct from (old.archived_at is null) then
    insert into public.facility_updates (request_id, kind, body, internal)
    values (new.id, 'edit', json_build_object('field', 'archived', 'to', new.archived_at is not null)::text, false);
  end if;
  return new;
end;
$$;
revoke all on function private.facility_requests_log_archive() from public, anon;
create trigger facility_requests_log_archive after update on public.facility_requests
  for each row execute function private.facility_requests_log_archive();
