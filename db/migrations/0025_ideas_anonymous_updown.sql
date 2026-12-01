-- 0025: Ideas board changes (Ryan, 2026-11-30).
-- 1. Anonymous: no names on ideas. The author's name is no longer stored
--    (author_id stays, only so the author can still see an idea they shared
--    after it's hidden; staff can't turn an id into a name).
-- 2. Up or down votes: one vote per person per idea, +1 or -1, which they can
--    change or take back as often as they like. Totals are the sum.
-- Applied 2026-11-30 via the MCP connector with Ryan's OK.

create or replace function private.ideas_before_write()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.author_id   := auth.uid();
    new.author_name := null;
    new.status      := 'review';
    new.hidden      := false;
    new.created_at  := now();
  else
    new.author_id   := old.author_id;
    new.author_name := null;
    new.created_at  := old.created_at;
    new.title       := old.title;
    new.details     := old.details;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

-- After the new trigger, so the clear isn't put back by the old one.
update public.ideas set author_name = null;

alter table public.idea_votes add column value smallint not null default 1 check (value in (-1, 1));

create or replace function private.idea_votes_before_write()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.user_id := auth.uid();
    new.created_at := now();
  else
    new.user_id := old.user_id;
    new.idea_id := old.idea_id;
    new.created_at := now();
  end if;
  return new;
end;
$$;
drop trigger idea_votes_before_insert on public.idea_votes;
create trigger idea_votes_before_write before insert or update on public.idea_votes
  for each row execute function private.idea_votes_before_write();
revoke all on function private.idea_votes_before_write() from public, anon;
grant execute on function private.idea_votes_before_write() to authenticated;

create policy "Staff change their own vote"
  on public.idea_votes for update to authenticated
  using ((select public.is_cf_staff()) and user_id = (select auth.uid()))
  with check ((select public.is_cf_staff()) and user_id = (select auth.uid()));
grant update (value) on public.idea_votes to authenticated;

-- Totals are now up minus down. Same name and shape, so the page keeps working.
create or replace function public.idea_vote_counts()
returns table (idea_id bigint, votes integer)
language sql stable security definer set search_path = ''
as $$
  select v.idea_id, sum(v.value)::int
    from public.idea_votes v
    join public.ideas i on i.id = v.idea_id
   where public.is_cf_staff() and (not i.hidden or private.has_role('admin'))
   group by v.idea_id;
$$;
