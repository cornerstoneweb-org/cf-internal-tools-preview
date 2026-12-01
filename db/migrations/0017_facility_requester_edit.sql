-- 0017: The person who sent a facilities request can edit it while it is
-- open (Ryan, 2026-11-30): title, campus, location, details and priority.
-- They still can't change its status, who it's assigned to, the vendor or
-- any approval. The facilities team and admin can edit any request (0005).
-- Every change shows in the request's History with its before and after,
-- who made it and when. Applied 2026-11-30 via the MCP connector with Ryan's OK.

-- 1. History rows can now say a request was edited.
alter table public.facility_updates drop constraint facility_updates_kind_check;
alter table public.facility_updates add constraint facility_updates_kind_check
  check (kind in ('comment','submitted','status','assign','priority','approval','edit'));

-- 2. Requesters may update their own open requests (the trigger below limits
--    which columns). Policies combine with OR, so the team policy still applies.
create policy "Requesters can edit their own open requests"
  on public.facility_requests for update to authenticated
  using ((select public.is_cf_staff()) and requester_id = (select auth.uid()) and status <> 'done')
  with check ((select public.is_cf_staff()) and requester_id = (select auth.uid()));

-- 3. Same rules as 0014, plus: someone outside the team can't touch the
--    team's fields, whatever they send.
create or replace function private.facility_requests_before_update()
returns trigger language plpgsql set search_path = ''
as $$
declare
  is_admin boolean := private.has_role('admin');
  is_team  boolean := private.facilities_access();
  approval_changed boolean :=
       new.approval_status is distinct from old.approval_status
    or new.approval_amount is distinct from old.approval_amount
    or new.approval_note   is distinct from old.approval_note;
begin
  new.requester_id    := old.requester_id;
  new.requester_email := old.requester_email;
  new.requester_name  := old.requester_name;
  new.created_at      := old.created_at;
  new.updated_at      := now();

  if not is_team then
    if new.status is distinct from old.status
       or new.assignee_email is distinct from old.assignee_email
       or new.vendor is distinct from old.vendor
       or approval_changed then
      raise exception 'Only the facilities team can change status, assignment or approval';
    end if;
  end if;

  if new.status = 'done' and old.status <> 'done' then new.closed_at := now();
  elsif new.status <> 'done' then new.closed_at := null;
  else new.closed_at := old.closed_at;
  end if;

  new.approval_decided_by := old.approval_decided_by;
  new.approval_decided_at := old.approval_decided_at;

  if approval_changed and not is_admin then
    if old.approval_status in ('approved', 'declined') then
      raise exception 'Only an admin can change an approval once it is decided';
    end if;
    if new.approval_status in ('approved', 'declined') then
      raise exception 'Only an admin can approve or decline a request';
    end if;
  end if;

  if new.approval_status is distinct from old.approval_status then
    if new.approval_status in ('approved', 'declined') then
      new.approval_decided_by := lower(auth.jwt() ->> 'email');
      new.approval_decided_at := now();
    else
      new.approval_decided_by := null;
      new.approval_decided_at := null;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.facility_requests_before_update() from public, anon;

-- 4. History: every change records what it was and what it is now, as
--    {"field","from","to"} JSON the page turns into words (Ryan, Nov 30).
--    Who made it and when come from the row's author and time (0005).
--    Details are long, so only "details updated" is recorded for them.
create or replace function private.facility_requests_log()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  f text;
  a text;
  b text;
begin
  if tg_op = 'INSERT' then
    insert into public.facility_updates (request_id, kind, body, internal)
    values (new.id, 'submitted', 'Submitted', false);
    return new;
  end if;
  foreach f in array array['title','location','campus'] loop
    a := case f when 'title' then old.title when 'location' then old.location else old.campus end;
    b := case f when 'title' then new.title when 'location' then new.location else new.campus end;
    if a is distinct from b then
      insert into public.facility_updates (request_id, kind, body, internal)
      values (new.id, 'edit', json_build_object('field', f, 'from', a, 'to', b)::text, false);
    end if;
  end loop;
  if new.details is distinct from old.details then
    insert into public.facility_updates (request_id, kind, body, internal)
    values (new.id, 'edit', json_build_object('field', 'details')::text, false);
  end if;
  if new.status is distinct from old.status then
    insert into public.facility_updates (request_id, kind, body, internal)
    values (new.id, 'status', json_build_object('field', 'status', 'from', old.status, 'to', new.status)::text, false);
  end if;
  if new.assignee_email is distinct from old.assignee_email or new.vendor is distinct from old.vendor then
    insert into public.facility_updates (request_id, kind, body, internal)
    values (new.id, 'assign', json_build_object('field', 'assign',
      'from', coalesce(old.vendor, old.assignee_email), 'to', coalesce(new.vendor, new.assignee_email))::text, false);
  end if;
  if new.priority is distinct from old.priority then
    insert into public.facility_updates (request_id, kind, body, internal)
    values (new.id, 'priority', json_build_object('field', 'priority', 'from', old.priority, 'to', new.priority)::text, false);
  end if;
  if new.approval_status is distinct from old.approval_status then
    insert into public.facility_updates (request_id, kind, body, internal)
    values (new.id, 'approval', 'Approval: ' || coalesce(new.approval_status, 'cleared'), true);
  end if;
  return new;
end;
$$;
revoke all on function private.facility_requests_log() from public, anon;
