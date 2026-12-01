-- 0026: Ideas board (Ryan, 2026-11-30): store who shared each idea again, but
-- never show it. The page shows no names and no dates.
-- Staff can't read the author columns at all (column grants below); Ryan can
-- see them in Supabase (Table editor) if he needs to know.
-- Applied 2026-11-30 via the MCP connector with Ryan's OK (rolled-back test passed).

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

-- Put back the names 0025 cleared (from the author's account and the directory).
alter table public.ideas disable trigger ideas_before_write;
update public.ideas i
   set author_name = coalesce(
         (select coalesce(nullif(s.preferred_name, ''), s.first_name) || ' ' || s.last_name
            from auth.users u join public.staff_directory s on lower(s.email) = lower(u.email)
           where u.id = i.author_id limit 1),
         (select u.email from auth.users u where u.id = i.author_id))
 where i.author_name is null and i.author_id is not null;
alter table public.ideas enable trigger ideas_before_write;

-- Staff can read only these columns; author_id and author_name stay private.
revoke select on public.ideas from authenticated;
grant select (id, title, details, status, hidden, created_at, updated_at) on public.ideas to authenticated;
