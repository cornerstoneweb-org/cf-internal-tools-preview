-- 0018: A short "What's going on?" summary between the request's name and
-- its detailed description (Ryan, 2026-11-30). Up to 300 characters.
-- Requesters can edit it on their own open requests like the other wording
-- (0017). Changes show in History as "Summary updated".
-- Applied 2026-11-30 via the MCP connector with Ryan's OK.

alter table public.facility_requests
  add column summary text check (length(summary) <= 300);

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
  if new.summary is distinct from old.summary then
    insert into public.facility_updates (request_id, kind, body, internal)
    values (new.id, 'edit', json_build_object('field', 'summary')::text, false);
  end if;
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
