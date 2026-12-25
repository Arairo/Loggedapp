-- Recently deleted: a deleted project waits 30 days, so you can change your mind.
-- Run once in the Supabase SQL editor, after 0005_videos.sql. Running it twice does no harm.
begin;

do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'media' and column_name = 'seconds') then
    raise exception 'Run "Logged videos update.sql" first, then run this one again. Nothing was changed.';
  end if;
end $$;

-- Set only by the functions below. There is no grant to change it, so the app can't write it directly.
alter table public.projects add column if not exists deleted_at timestamptz;

-- The one list of projects you may open. A deleted one is in nobody's list, so every rule built on this hides it.
create or replace function private.my_projects() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select id from public.projects where owner_id = (select auth.uid()) and deleted_at is null
  union all
  select m.project_id from public.project_members m join public.projects p on p.id = m.project_id
    where m.user_id = (select auth.uid()) and p.deleted_at is null;
$$;
-- Sharing, inviting and the rest are for the owner of a project that isn't deleted.
create or replace function private.is_owner(p_project uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.projects where id = p_project and owner_id = (select auth.uid()) and deleted_at is null);
$$;

drop policy if exists projects_read on public.projects;
create policy projects_read on public.projects for select to authenticated
  using ((owner_id = (select auth.uid()) and deleted_at is null) or id in (select private.my_projects()));

-- Same as before, except that the owner still reaches the files of a project they deleted: to see its cover, and to remove them for good.
create or replace function private.photo_access(p_name text, p_uploader text, p_remove boolean) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := (select auth.uid()); v_path text := regexp_replace(p_name, '(-s\.jpg|\.mp4)$', '.jpg'); v_project uuid; v_owner boolean; e record;
begin
  if v_me is null or p_name !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/' then return false; end if;
  v_project := split_part(p_name, '/', 1)::uuid;
  v_owner := exists (select 1 from public.projects where id = v_project and owner_id = v_me);
  select x.author_id, x.is_private into e from public.media m join public.entries x on x.id = m.entry_id where m.path = v_path;
  if found then
    if e.is_private then return e.author_id = v_me; end if;
    return v_owner or (public.can_access_project(v_project) and (not p_remove or e.author_id is not distinct from v_me));
  end if;
  if not v_owner and not public.can_access_project(v_project) then return false; end if;
  return p_uploader = v_me::text or exists (select 1 from public.projects where id = v_project and leftovers_path = v_path);
end $$;

-- Puts a project in Recently deleted. The app takes its shared page down first. This makes sure of it, and stops every invite.
create or replace function public.bin_project(p_project uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_owner(p_project) then raise exception 'Project not found'; end if;
  update public.projects set deleted_at = now(), shared = null, shared_at = null where id = p_project;
  delete from private.project_invites where project_id = p_project;
end $$;

-- Your deleted projects, newest first.
create or replace function public.binned_projects() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'title', p.title, 'deleted_at', p.deleted_at,
    'expired', p.deleted_at <= now() - interval '30 days',
    'team', exists (select 1 from public.project_members m where m.project_id = p.id),
    'photo', (select m.path from public.media m join public.entries e on e.id = m.entry_id where m.id = p.cover_media_id and (not e.is_private or e.author_id = p.owner_id))
  ) order by p.deleted_at desc), '[]'::jsonb)
  from public.projects p where p.owner_id = (select auth.uid()) and p.deleted_at is not null;
$$;

-- Brings it back exactly as it was, team included. It comes back private: sharing it again is a choice.
create or replace function public.restore_project(p_project uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.projects set deleted_at = null
    where id = p_project and owner_id = (select auth.uid()) and deleted_at > now() - interval '30 days';
  if not found then raise exception 'That project can''t be brought back any more'; end if;
end $$;

-- The files to remove before a deleted project goes for good. A teammate's Only me photos stay out of it.
create or replace function public.binned_files(p_project uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(f.path), '[]'::jsonb) from (
    select m.path from public.media m join public.entries e on e.id = m.entry_id where m.project_id = p_project and (not e.is_private or e.author_id = (select auth.uid()))
    union all select leftovers_path from public.projects where id = p_project and leftovers_path is not null
  ) f where exists (select 1 from public.projects where id = p_project and owner_id = (select auth.uid()) and deleted_at is not null);
$$;

-- For good. Only from Recently deleted, never in one step.
create or replace function public.delete_binned(p_project uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.projects where id = p_project and owner_id = (select auth.uid()) and deleted_at is not null;
  if not found then raise exception 'Project not found'; end if;
end $$;

-- Same as before, except that a team project you already deleted no longer stands in the way.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := (select auth.uid());
begin
  perform 1 from public.projects where owner_id = v_me for update;
  if exists (select 1 from public.projects p join public.project_members m on m.project_id = p.id where p.owner_id = v_me and p.deleted_at is null) then
    raise exception 'Hand over or delete the projects you share with a team first';
  end if;
  -- let go of covers first: deleting several entries at once while one holds the cover breaks a foreign key
  update public.projects set cover_media_id = null where cover_media_id in (
    select m.id from public.media m join public.entries e on e.id = m.entry_id where e.author_id = v_me and e.is_private);
  delete from public.entries where author_id = v_me and is_private;
  -- and take the name off pages a team already shares
  update public.projects p set shared = jsonb_set(p.shared, '{team}', (p.shared -> 'team') - f.display_name)
    from public.profiles f where f.id = v_me and jsonb_typeof(p.shared -> 'team') = 'array'
      and p.id in (select m.project_id from public.project_members m where m.user_id = v_me);
  delete from auth.users where id = v_me;
end $$;

-- Deleting a live project in one step isn't possible any more, even for a request that skips the app.
revoke delete on public.projects from authenticated;
revoke all on function public.bin_project(uuid), public.binned_projects(), public.restore_project(uuid),
  public.binned_files(uuid), public.delete_binned(uuid) from public, anon, authenticated;
grant execute on function public.bin_project(uuid), public.binned_projects(), public.restore_project(uuid),
  public.binned_files(uuid), public.delete_binned(uuid) to authenticated;

commit;
