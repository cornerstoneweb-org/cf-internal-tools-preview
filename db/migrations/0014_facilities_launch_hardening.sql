-- 0014: Security fixes before Facilities Requests goes live.
-- From the 2026-10-24 security review (M4, M5) and the 2026-11-30 site check
-- (item 1). Applied 2026-11-30 via the MCP connector with Ryan's OK, after a
-- rolled-back test run (8 of 8 checks passed).

-- 1. quick_link_prefs: signed-in users only need read and write on their own
--    row. TRUNCATE ignores row rules, so take it (and the other two) away.
revoke truncate, references, trigger on public.quick_link_prefs from authenticated;

-- 2. Names on requests and comments come from the staff directory, not from
--    the person's own sign-in profile (which they can edit). Falls back to the
--    email address when someone is not in the directory.
create or replace function private.display_name()
returns text language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select coalesce(nullif(s.preferred_name, ''), s.first_name) || ' ' || s.last_name
       from public.staff_directory s
      where lower(s.email) = lower(auth.jwt() ->> 'email')
      order by s.active desc
      limit 1),
    lower(auth.jwt() ->> 'email')
  );
$$;
revoke all on function private.display_name() from public, anon;
grant execute on function private.display_name() to authenticated;

-- 3. Approval fields. Facilities can ask for an approval (set it to pending,
--    with an amount and a note) or withdraw a pending ask. Only an admin can
--    approve, decline, or change anything once a decision is made. Who
--    decided and when are always set by the database.
create or replace function private.facility_requests_before_update()
returns trigger language plpgsql set search_path = ''
as $$
declare
  is_admin boolean := private.has_role('admin');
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

  if new.status = 'done' and old.status <> 'done' then new.closed_at := now();
  elsif new.status <> 'done' then new.closed_at := null;
  else new.closed_at := old.closed_at;
  end if;

  -- Never taken from the client.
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
