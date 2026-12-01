-- 0021: Personal Teams message to the requester when a request's status
-- changes (Ryan, 2026-11-30). After a status change the database calls the
-- facilities-notify-requester Edge Function with just the request id.
-- requester_notified_status records the last status announced, so each one
-- is sent once. Only the function (service role) can set it.
-- NOT YET APPLIED: apply after the person Workflow and its secret exist.

alter table public.facility_requests add column requester_notified_status text;

create or replace function private.facility_requests_guard_notified()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    if tg_op = 'INSERT' then
      new.teams_notified_at := null;
      new.requester_notified_status := null;
    else
      new.teams_notified_at := old.teams_notified_at;
      new.requester_notified_status := old.requester_notified_status;
    end if;
  end if;
  return new;
end;
$$;

create or replace function private.facility_requests_notify_requester()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    perform net.http_post(
      url := 'https://dulpvxsmzgewrqwwkkjp.supabase.co/functions/v1/facilities-notify-requester',
      body := jsonb_build_object('id', new.id),
      headers := '{"Content-Type": "application/json"}'::jsonb
    );
  end if;
  return new;
end;
$$;
revoke all on function private.facility_requests_notify_requester() from public, anon;
grant execute on function private.facility_requests_notify_requester() to authenticated, service_role;
create trigger facility_requests_notify_requester after update on public.facility_requests
  for each row execute function private.facility_requests_notify_requester();
