-- 0028: Teams card for new IT requests (Ryan, 2026-12-01). Copy of 0019/0020
-- for IT. After each new request, the database calls the it-notify Edge
-- Function (db/functions/it-notify) with just the request id. The function
-- reads the request itself and posts one card to the IT channel.
-- teams_notified_at (0027) records that the card went out; only the
-- function (service role) can set it (0027's before-update trigger).
-- The Teams address lives ONLY in the function secret TEAMS_IT_WEBHOOK_URL.

grant usage on schema private to service_role;

create or replace function private.it_requests_notify_teams()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform net.http_post(
    url := 'https://dulpvxsmzgewrqwwkkjp.supabase.co/functions/v1/it-notify',
    body := jsonb_build_object('id', new.id),
    headers := '{"Content-Type": "application/json"}'::jsonb
  );
  return new;
end;
$$;
revoke all on function private.it_requests_notify_teams() from public, anon;
grant execute on function private.it_requests_notify_teams() to authenticated, service_role;
create trigger it_requests_notify_teams after insert on public.it_requests
  for each row execute function private.it_requests_notify_teams();
