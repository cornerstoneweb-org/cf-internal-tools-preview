-- 0034: New IT requests are assigned to the IT team by default (Ryan,
-- 2026-12-02), so Dennis doesn't have to assign each one himself. When the
-- IT team (private.app_roles role 'it') has exactly one person, a new
-- request is assigned to them; with more than one, it stays unassigned.
-- No email lives in this public file. Status stays New.

-- Staff can't read app_roles, so the lookup runs as the owner.
create or replace function private.it_default_assignee()
returns text language sql stable security definer set search_path = ''
as $$
  select case when count(*) = 1 then min(a.email) end
    from private.app_roles a where a.role = 'it';
$$;
revoke all on function private.it_default_assignee() from public, anon;
grant execute on function private.it_default_assignee() to authenticated, service_role;

create or replace function private.it_requests_before_insert()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.requester_id      := auth.uid();
  new.requester_email   := lower(auth.jwt() ->> 'email');
  new.requester_name    := private.display_name();
  new.status            := 'new';
  new.assignee_email    := private.it_default_assignee();
  new.created_at        := now();
  new.updated_at        := now();
  new.closed_at         := null;
  new.archived_at       := null;
  new.archived_by       := null;
  new.teams_notified_at := null;
  return new;
end;
$$;
