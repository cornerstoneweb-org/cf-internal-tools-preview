-- 0024: Ideas board (Ryan, 2026-11-30). Staff share ideas for the Staff Hub
-- and vote on them; Ryan (admin) sets each idea's status and can hide one.
-- Data classification: staff-only. Lives only in Supabase behind RLS.
--
-- Who can do what
--   Not signed in / non-CF account : nothing
--   CF staff : see visible ideas (and their own, even if hidden), share an
--              idea, vote once per idea and take their vote back. Who voted
--              for what is private: staff read only their own votes; totals
--              come from idea_vote_counts().
--   Admin    : everything staff can, plus see hidden ideas, set status, hide
--   Server-set: author, status on submit, hidden on submit, timestamps
--
-- Applied 2026-11-30 via the MCP connector with Ryan's OK. Dry run 7 of 7.

create table public.ideas (
  id          bigint generated always as identity primary key,
  title       text not null check (length(title) between 3 and 120),
  details     text check (length(details) <= 1000),
  status      text not null default 'review'
              check (status in ('review','planned','building','done','notnow')),
  hidden      boolean not null default false,
  author_id   uuid,
  author_name text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.idea_votes (
  idea_id    bigint not null references public.ideas(id) on delete cascade,
  user_id    uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (idea_id, user_id)
);
create index idea_votes_idea_idx on public.idea_votes (idea_id);

create or replace function private.ideas_before_write()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.author_id   := auth.uid();
    new.author_name := private.display_name();
    new.status      := 'review';
    new.hidden      := false;
    new.created_at  := now();
  else
    new.author_id   := old.author_id;
    new.author_name := old.author_name;
    new.created_at  := old.created_at;
    new.title       := old.title;
    new.details     := old.details;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger ideas_before_write before insert or update on public.ideas
  for each row execute function private.ideas_before_write();

create or replace function private.idea_votes_before_insert()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.user_id := auth.uid();
  new.created_at := now();
  return new;
end;
$$;
create trigger idea_votes_before_insert before insert on public.idea_votes
  for each row execute function private.idea_votes_before_insert();

alter table public.ideas enable row level security;
alter table public.idea_votes enable row level security;

create policy "Staff see visible ideas and their own; admin sees all"
  on public.ideas for select to authenticated
  using ((select public.is_cf_staff())
         and (not hidden or author_id = (select auth.uid()) or (select private.has_role('admin'))));
create policy "Staff can share ideas"
  on public.ideas for insert to authenticated
  with check ((select public.is_cf_staff()));
create policy "Admin sets status and hides"
  on public.ideas for update to authenticated
  using ((select private.has_role('admin')))
  with check ((select private.has_role('admin')));

create policy "Staff see their own votes"
  on public.idea_votes for select to authenticated
  using ((select public.is_cf_staff()) and user_id = (select auth.uid()));
create policy "Staff vote once per visible idea"
  on public.idea_votes for insert to authenticated
  with check ((select public.is_cf_staff()) and user_id = (select auth.uid())
              and exists (select 1 from public.ideas i where i.id = idea_id and not i.hidden));
create policy "Staff take back their own vote"
  on public.idea_votes for delete to authenticated
  using ((select public.is_cf_staff()) and user_id = (select auth.uid()));

-- Vote totals without revealing who voted.
create or replace function public.idea_vote_counts()
returns table (idea_id bigint, votes integer)
language sql stable security definer set search_path = ''
as $$
  select v.idea_id, count(*)::int
    from public.idea_votes v
    join public.ideas i on i.id = v.idea_id
   where public.is_cf_staff() and (not i.hidden or private.has_role('admin'))
   group by v.idea_id;
$$;

-- Explicit grants. Nothing for anon.
revoke all on public.ideas, public.idea_votes from public, anon, authenticated;
grant select, insert, update on public.ideas to authenticated;
grant select, insert, delete on public.idea_votes to authenticated;
revoke all on function public.idea_vote_counts() from public, anon;
grant execute on function public.idea_vote_counts() to authenticated;
revoke all on function private.ideas_before_write(), private.idea_votes_before_insert() from public, anon;
grant execute on function private.ideas_before_write(), private.idea_votes_before_insert() to authenticated;
