-- 0027: IT Requests v1 (Ryan, 2026-12-01). A copy of Facilities Requests
-- (0005, 0014-0018, 0022, 0023) in one file, with Dennis as the whole IT
-- team. Data classification: staff-only. Lives only in Supabase behind RLS.
--
-- NOT YET APPLIED. Needs Ryan's OK. After applying:
--   1. Add Dennis to private.app_roles with role 'it' through the connector
--      (his email stays out of this public file, like Joe's).
--   2. Test signed out / non-CF / staff A / staff B / IT / admin in a
--      rolled-back transaction, then run the security advisor.
--   3. Set demo: "preview" in tools/it/config.js.
-- The Teams card per new request (copy of 0019/0020 and the
-- facilities-notify function) is a later migration, once Ryan picks the
-- Teams chat or channel for Dennis.
--
-- Differences from Facilities: every campus; an optional category (type);
-- no vendor or key fields; approvals left out (they're off on Facilities too).
--
-- Who can do what
--   Not signed in / non-CF account : nothing
--   CF staff : submit; see their OWN requests and non-private notes; edit
--              their own open requests (name, summary, details, category,
--              campus, location, priority) and archive/restore them; never
--              status or assignee; photos on their own requests only
--   IT team  : see and update all requests, private notes, delete notes, all photos
--   Admin    : everything the IT team can

-- 1. The shared role table gets an 'it' role. my_roles() and has_role()
--    from 0005 already work for any role.
alter table private.app_roles drop constraint app_roles_role_check;
alter table private.app_roles add constraint app_roles_role_check
  check (role in ('facilities','it','admin','budgets_all'));

create or replace function private.it_access()
returns boolean language sql stable security definer set search_path = ''
as $$ select private.has_role('it') or private.has_role('admin'); $$;

-- 2. Tables.
create table public.it_requests (
  id                bigint generated always as identity (start with 2001) primary key,
  type              text not null default 'other'
                    check (type in ('hardware','software','account','network','av','other')),
  campus            text not null check (length(campus) between 1 and 40),
  location          text not null check (length(location) between 1 and 200),
  title             text not null check (length(title) between 1 and 120),
  summary           text check (length(summary) <= 300),
  details           text check (length(details) <= 4000),
  priority          text not null default 'normal' check (priority in ('urgent','high','normal','low')),
  status            text not null default 'new' check (status in ('new','progress','waiting','done')),
  assignee_email    text check (length(assignee_email) <= 120),
  requester_id      uuid,
  requester_email   text,
  requester_name    text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  closed_at         timestamptz,
  archived_at       timestamptz,
  archived_by       text,
  teams_notified_at timestamptz
);
create index it_requests_requester_idx on public.it_requests (requester_id);
create index it_requests_status_idx on public.it_requests (status, created_at desc);

create table public.it_updates (
  id          bigint generated always as identity primary key,
  request_id  bigint not null references public.it_requests(id) on delete cascade,
  kind        text not null default 'comment'
              check (kind in ('comment','submitted','status','assign','priority','edit')),
  body        text not null check (length(body) between 1 and 4000),
  internal    boolean not null default false,
  author_id   uuid,
  author_name text,
  created_at  timestamptz not null default now()
);
create index it_updates_request_idx on public.it_updates (request_id, created_at);

create or replace function private.owns_it_request(rid bigint)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.is_cf_staff() and exists (
    select 1 from public.it_requests r where r.id = rid and r.requester_id = auth.uid()
  );
$$;

-- 3. Server-controlled fields. Nobody can fake who sent it, pre-set status,
--    assignee, archive or the Teams stamp. Outside the team, nobody can
--    change status or assignee.
create or replace function private.it_requests_before_insert()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.requester_id      := auth.uid();
  new.requester_email   := lower(auth.jwt() ->> 'email');
  new.requester_name    := private.display_name();
  new.status            := 'new';
  new.assignee_email    := null;
  new.created_at        := now();
  new.updated_at        := now();
  new.closed_at         := null;
  new.archived_at       := null;
  new.archived_by       := null;
  new.teams_notified_at := null;
  return new;
end;
$$;

create or replace function private.it_requests_before_update()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.requester_id    := old.requester_id;
  new.requester_email := old.requester_email;
  new.requester_name  := old.requester_name;
  new.created_at      := old.created_at;
  new.updated_at      := now();

  if not private.it_access() then
    if new.status is distinct from old.status
       or new.assignee_email is distinct from old.assignee_email then
      raise exception 'Only the IT team can change status or assignment';
    end if;
  end if;

  if new.status = 'done' and old.status <> 'done' then new.closed_at := now();
  elsif new.status <> 'done' then new.closed_at := null;
  else new.closed_at := old.closed_at;
  end if;

  -- Archive: the database stamps who and when.
  if new.archived_at is not null and old.archived_at is null then
    new.archived_at := now();
    new.archived_by := private.display_name();
  elsif new.archived_at is null then
    new.archived_by := null;
  else
    new.archived_at := old.archived_at;
    new.archived_by := old.archived_by;
  end if;

  -- Only the (future) Teams function may set this.
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    new.teams_notified_at := old.teams_notified_at;
  end if;
  return new;
end;
$$;

-- 4. History: every change records before and after as {"field","from","to"}
--    JSON the page turns into words (same as Facilities 0017/0018/0022).
create or replace function private.it_requests_log()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  f text;
  a text;
  b text;
begin
  if tg_op = 'INSERT' then
    insert into public.it_updates (request_id, kind, body, internal)
    values (new.id, 'submitted', 'Submitted', false);
    return new;
  end if;
  foreach f in array array['title','location','campus','type'] loop
    a := case f when 'title' then old.title when 'location' then old.location when 'campus' then old.campus else old.type end;
    b := case f when 'title' then new.title when 'location' then new.location when 'campus' then new.campus else new.type end;
    if a is distinct from b then
      insert into public.it_updates (request_id, kind, body, internal)
      values (new.id, 'edit', json_build_object('field', f, 'from', a, 'to', b)::text, false);
    end if;
  end loop;
  if new.summary is distinct from old.summary then
    insert into public.it_updates (request_id, kind, body, internal)
    values (new.id, 'edit', json_build_object('field', 'summary')::text, false);
  end if;
  if new.details is distinct from old.details then
    insert into public.it_updates (request_id, kind, body, internal)
    values (new.id, 'edit', json_build_object('field', 'details')::text, false);
  end if;
  if new.status is distinct from old.status then
    insert into public.it_updates (request_id, kind, body, internal)
    values (new.id, 'status', json_build_object('field', 'status', 'from', old.status, 'to', new.status)::text, false);
  end if;
  if new.assignee_email is distinct from old.assignee_email then
    insert into public.it_updates (request_id, kind, body, internal)
    values (new.id, 'assign', json_build_object('field', 'assign', 'from', old.assignee_email, 'to', new.assignee_email)::text, false);
  end if;
  if new.priority is distinct from old.priority then
    insert into public.it_updates (request_id, kind, body, internal)
    values (new.id, 'priority', json_build_object('field', 'priority', 'from', old.priority, 'to', new.priority)::text, false);
  end if;
  if (new.archived_at is null) is distinct from (old.archived_at is null) then
    insert into public.it_updates (request_id, kind, body, internal)
    values (new.id, 'edit', json_build_object('field', 'archived', 'to', new.archived_at is not null)::text, false);
  end if;
  return new;
end;
$$;

create or replace function private.it_updates_before_insert()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.author_id   := auth.uid();
  new.author_name := private.display_name();
  new.created_at  := now();
  return new;
end;
$$;

create trigger it_requests_bi before insert on public.it_requests
  for each row execute function private.it_requests_before_insert();
create trigger it_requests_bu before update on public.it_requests
  for each row execute function private.it_requests_before_update();
create trigger it_requests_ai after insert on public.it_requests
  for each row execute function private.it_requests_log();
create trigger it_requests_au after update on public.it_requests
  for each row execute function private.it_requests_log();
create trigger it_updates_bi before insert on public.it_updates
  for each row execute function private.it_updates_before_insert();

-- 5. RLS.
alter table public.it_requests enable row level security;
alter table public.it_updates  enable row level security;

create policy "Staff see their own IT requests; IT and admin see all"
  on public.it_requests for select to authenticated
  using ((select public.is_cf_staff())
         and (requester_id = (select auth.uid()) or (select private.it_access())));

create policy "CF staff can submit IT requests"
  on public.it_requests for insert to authenticated
  with check ((select public.is_cf_staff()));

create policy "IT and admin can update IT requests"
  on public.it_requests for update to authenticated
  using ((select private.it_access()))
  with check ((select private.it_access()));

create policy "Requesters can edit their own open IT requests"
  on public.it_requests for update to authenticated
  using ((select public.is_cf_staff()) and requester_id = (select auth.uid()) and status <> 'done')
  with check ((select public.is_cf_staff()) and requester_id = (select auth.uid()));

create policy "IT sees all IT updates; requester sees non-private on their own"
  on public.it_updates for select to authenticated
  using ((select private.it_access())
         or (not internal and private.owns_it_request(request_id)));

create policy "IT or requester can add IT notes"
  on public.it_updates for insert to authenticated
  with check (kind = 'comment' and (
    (select private.it_access())
    or (not internal and private.owns_it_request(request_id))));

create policy "IT can delete IT notes"
  on public.it_updates for delete to authenticated
  using (kind = 'comment' and (select private.it_access()));

-- 6. Explicit grants. Nothing for anon.
revoke all on public.it_requests, public.it_updates from public, anon, authenticated;
grant select, insert, update on public.it_requests to authenticated;
grant select, insert, delete on public.it_updates to authenticated;
grant select, update on public.it_requests to service_role;   -- for the future Teams card

revoke all on function private.it_access(), private.owns_it_request(bigint),
  private.it_requests_before_insert(), private.it_requests_before_update(),
  private.it_requests_log(), private.it_updates_before_insert() from public, anon;
grant execute on function private.it_access(), private.owns_it_request(bigint),
  private.it_requests_before_insert(), private.it_requests_before_update(),
  private.it_requests_log(), private.it_updates_before_insert() to authenticated, service_role;

-- 7. The IT team list for Assigned to and names in History (like 0016).
create or replace function public.it_team()
returns table (email text, name text, role text)
language sql stable security definer set search_path = ''
as $$
  select a.email,
         coalesce(
           (select coalesce(nullif(s.preferred_name, ''), s.first_name) || ' ' || s.last_name
              from public.staff_directory s
             where lower(s.email) = a.email
             order by s.active desc
             limit 1),
           a.email),
         a.role
    from private.app_roles a
   where public.is_cf_staff() and a.role = 'it'
   order by 2;
$$;
revoke all on function public.it_team() from public, anon;
grant execute on function public.it_team() to authenticated;

-- 8. Private photo bucket: <request id>/<file>, max 4 per request, images only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('it-photos', 'it-photos', false, 10485760,
        array['image/jpeg','image/png','image/webp','image/heic','image/heif']);

create or replace function private.can_see_it_photo(path text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select private.photo_request_id(path) is not null
     and (private.it_access() or private.owns_it_request(private.photo_request_id(path)));
$$;

create or replace function private.it_photo_slots_left(path text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select (select count(*) from storage.objects o
          where o.bucket_id = 'it-photos'
            and split_part(o.name, '/', 1) = split_part(path, '/', 1)) < 4;
$$;
revoke all on function private.can_see_it_photo(text), private.it_photo_slots_left(text) from public, anon;
grant execute on function private.can_see_it_photo(text), private.it_photo_slots_left(text) to authenticated;

create policy "IT photos: requester and IT can view"
  on storage.objects for select to authenticated
  using (bucket_id = 'it-photos' and private.can_see_it_photo(name));

create policy "IT photos: requester and IT can upload, max 4"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'it-photos'
              and private.can_see_it_photo(name)
              and private.it_photo_slots_left(name));
