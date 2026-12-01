-- 0019: Teams card for new facilities requests (Ryan, 2026-11-30).
-- After each new request, the database calls the facilities-notify Edge
-- Function (db/functions/facilities-notify) with just the request id. The
-- function reads the request itself and posts one card to the Facilities
-- channel. teams_notified_at records that the card went out, so a request
-- is never posted twice. Only the function (service role) can set it.
-- Applied 2026-11-30 via the MCP connector as part of Ryan's "work through
-- Supabase and Teams".

create extension if not exists pg_net with schema extensions;

alter table public.facility_requests add column teams_notified_at timestamptz;

-- Nobody but the function can set or clear it.
create or replace function private.facility_requests_guard_notified()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    if tg_op = 'INSERT' then new.teams_notified_at := null;
    else new.teams_notified_at := old.teams_notified_at;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.facility_requests_guard_notified() from public, anon;
create trigger facility_requests_guard_notified before insert or update on public.facility_requests
  for each row execute function private.facility_requests_guard_notified();

-- After a new request: ask the function to post the card. pg_net sends it in
-- the background, so a slow or failed call never blocks the request itself.
create or replace function private.facility_requests_notify_teams()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform net.http_post(
    url := 'https://dulpvxsmzgewrqwwkkjp.supabase.co/functions/v1/facilities-notify',
    body := jsonb_build_object('id', new.id),
    headers := '{"Content-Type": "application/json"}'::jsonb
  );
  return new;
end;
$$;
revoke all on function private.facility_requests_notify_teams() from public, anon;
create trigger facility_requests_notify_teams after insert on public.facility_requests
  for each row execute function private.facility_requests_notify_teams();
