-- Teams: invite people to one project, see who added what, leave, hand over.
-- Run once in the Supabase SQL editor, after 0003_sizes.sql.
-- owner_id stays the only record of who owns a project. Members are everyone else in it.
create schema if not exists private;
grant usage on schema private to authenticated;

create table public.project_members (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  size text check (size in ('S', 'M', 'L')), -- how big this project's block is on this person's own home page
  primary key (project_id, user_id)
);
create index on public.project_members (user_id);

create table private.project_invites (
  token_hash text primary key,
  project_id uuid not null references public.projects (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days'
);
create index on private.project_invites (project_id);
alter table public.project_members enable row level security;
alter table private.project_invites enable row level security; -- no policies and no grants: functions only
revoke all on public.project_members, private.project_invites from public, anon, authenticated;
grant select, update (size) on public.project_members to authenticated;

-- The one list of projects you may open. Runs once per query, not once per row.
create function private.my_projects() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select id from public.projects where owner_id = (select auth.uid())
  union all
  select project_id from public.project_members where user_id = (select auth.uid());
$$;
create or replace function public.can_access_project(p_project uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_project in (select private.my_projects());
$$;
create function private.is_owner(p_project uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.projects where id = p_project and owner_id = (select auth.uid()));
$$;

-- A leaver's work stays with the team, without a name.
alter table public.entries alter column author_id drop not null;
alter table public.entries drop constraint entries_author_id_fkey;
alter table public.entries add constraint entries_author_id_fkey
  foreign key (author_id) references auth.users (id) on delete set null;
create index on public.entries (author_id);

drop policy own_projects on public.projects;
create policy projects_read on public.projects for select to authenticated
  using (owner_id = (select auth.uid()) or id in (select private.my_projects()));
create policy projects_add on public.projects for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy projects_change on public.projects for update to authenticated
  using (id in (select private.my_projects())) with check (id in (select private.my_projects()));
create policy projects_remove on public.projects for delete to authenticated
  using (owner_id = (select auth.uid()));

-- Column grants are the same for owner and member, so owner-only columns need a trigger.
create function private.guard_project() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.owner_id is distinct from (select auth.uid())
     and (new.title, new.my_part, new.size) is distinct from (old.title, old.my_part, old.size) then
    raise exception 'Only the owner can change that' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger projects_guard before update of title, my_part, size on public.projects
  for each row execute function private.guard_project();

create policy members_read on public.project_members for select to authenticated
  using (project_id in (select private.my_projects()));
create policy members_own_size on public.project_members for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy project_entries on public.entries;
create policy entries_read on public.entries for select to authenticated
  using (case when is_private then author_id = (select auth.uid()) else project_id in (select private.my_projects()) end);
create policy entries_add on public.entries for insert to authenticated
  with check (author_id = (select auth.uid()) and project_id in (select private.my_projects()));
create policy entries_change on public.entries for update to authenticated
  using (author_id = (select auth.uid()) and project_id in (select private.my_projects()))
  with check (author_id = (select auth.uid()) and project_id in (select private.my_projects()));
create policy entries_remove on public.entries for delete to authenticated
  using ((author_id = (select auth.uid()) and (is_private or project_id in (select private.my_projects())))
    or (not is_private and private.is_owner(project_id)));

-- A photo is exactly as visible as its entry: this subquery obeys the entries policies.
drop policy project_media on public.media;
create policy media_read on public.media for select to authenticated using (entry_id in (select id from public.entries));
create policy media_add on public.media for insert to authenticated
  with check (project_id in (select private.my_projects())
    and entry_id in (select id from public.entries where author_id = (select auth.uid())));
create policy media_remove on public.media for delete to authenticated
  using (entry_id in (select id from public.entries where author_id = (select auth.uid())) or (private.is_owner(project_id) and entry_id in (select id from public.entries)));

-- Everyone in the project can change its plan, parts and links.
drop policy project_parts on public.parts;
drop policy project_links on public.links;
drop policy project_steps on public.steps;
create policy project_parts on public.parts for all to authenticated
  using (project_id in (select private.my_projects())) with check (project_id in (select private.my_projects()));
create policy project_links on public.links for all to authenticated
  using (project_id in (select private.my_projects())) with check (project_id in (select private.my_projects()));
create policy project_steps on public.steps for all to authenticated
  using (project_id in (select private.my_projects())) with check (project_id in (select private.my_projects()));

-- "I'll do this". You can only ever put your own name on a step, or take a name off.
alter table public.steps add column claimed_by uuid references auth.users (id) on delete set null;
create index on public.steps (claimed_by);
grant update (claimed_by) on public.steps to authenticated;
create function private.guard_step() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.claimed_by is not null and new.claimed_by is distinct from old.claimed_by and new.claimed_by is distinct from (select auth.uid()) then
    raise exception 'You can only put your own name on a step' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger steps_guard before update of claimed_by on public.steps
  for each row execute function private.guard_step();

-- Stored files. The entry decides first, so a hidden photo cannot be reached by naming it as the leftovers photo.
create function private.photo_access(p_name text, p_uploader text, p_remove boolean) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := (select auth.uid()); v_path text := regexp_replace(p_name, '-s\.jpg$', '.jpg'); v_project uuid; e record;
begin
  if v_me is null or p_name !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/' then return false; end if;
  v_project := split_part(p_name, '/', 1)::uuid;
  select x.author_id, x.is_private into e from public.media m join public.entries x on x.id = m.entry_id where m.path = v_path;
  if found then
    if e.is_private then return e.author_id = v_me; end if;
    return public.can_access_project(v_project) and (not p_remove or e.author_id is not distinct from v_me or private.is_owner(v_project));
  end if;
  if not public.can_access_project(v_project) then return false; end if;
  return p_uploader = v_me::text or exists (select 1 from public.projects where id = v_project and leftovers_path = v_path);
end $$;
drop policy logged_photos_select on storage.objects;
drop policy logged_photos_insert on storage.objects;
drop policy logged_photos_delete on storage.objects;
drop function public.can_access_photo(text);
create policy logged_photos_select on storage.objects for select to authenticated
  using (bucket_id = 'project-photos' and private.photo_access(name, owner_id, false));
create policy logged_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'project-photos' and name ~ '^[0-9a-f-]{36}/' and split_part(name, '/', 1) in (select x::text from private.my_projects() x));
create policy logged_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'project-photos' and private.photo_access(name, owner_id, true));
create policy shared_photos_owner on storage.objects for all to authenticated
  using (bucket_id = 'shared-photos' and split_part(name, '/', 1) in (select id::text from public.projects where owner_id = (select auth.uid())))
  with check (bucket_id = 'shared-photos' and split_part(name, '/', 1) in (select id::text from public.projects where owner_id = (select auth.uid())));

-- Only the owner shares. The older function does the work, out of reach.
alter function public.share_project(uuid, uuid) rename to share_project_all;
alter function public.share_project_all(uuid, uuid) set schema private;
create function public.share_project(p_project uuid, p_folder uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_owner(p_project) then raise exception 'Project not found'; end if;
  return private.share_project_all(p_project, p_folder);
end $$;
create or replace function public.stop_sharing(p_project uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_owner(p_project) then raise exception 'Project not found'; end if;
  update public.projects set shared = null, shared_at = null where id = p_project;
end $$;

-- Same as before, except that an Only me photo never becomes the cover, because teammates couldn't see it.
create or replace function public.add_entry(
  p_project uuid, p_body text, p_kind text, p_happened_on date, p_solves uuid, p_photos jsonb,
  p_private boolean default false, p_start boolean default true
) returns uuid
language plpgsql set search_path = '' as $$
declare v_id uuid;
begin
  if btrim(coalesce(p_body, '')) = '' and jsonb_array_length(coalesce(p_photos, '[]')) = 0 then
    raise exception 'Add a photo or a note first';
  end if;
  insert into public.entries (project_id, body, kind, happened_on, solves_id, is_private)
  values (p_project, btrim(coalesce(p_body, '')), p_kind, p_happened_on, p_solves, p_private)
  returning id into v_id;
  insert into public.media (project_id, entry_id, path, width, height, position)
  select p_project, v_id, x.value ->> 'path', (x.value ->> 'width')::int, (x.value ->> 'height')::int, x.ordinality::int
  from jsonb_array_elements(coalesce(p_photos, '[]')) with ordinality as x;
  update public.projects p set cover_media_id = new_photo.id
  from (select id from public.media where entry_id = v_id order by position desc limit 1) new_photo
  where p.id = p_project and not p_private and not p.cover_chosen and not exists (
    select 1 from public.media m join public.entries e on e.id = m.entry_id
    where m.id = p.cover_media_id and e.happened_on > p_happened_on);
  -- logging work on an idea or a paused project means you are building it
  if p_start then
    update public.projects set status = 'building' where id = p_project and status in ('idea', 'paused');
  end if;
  return v_id;
end $$;

-- Same as before, plus the names of the people who built it with you.
create or replace function public.preview_shared_project(p_project uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  if not public.can_access_project(p_project) then
    raise exception 'Project not found';
  end if;
  select jsonb_build_object(
      'title', p.title, 'summary', p.summary, 'status', p.status,
      'next_step', case when p.status = 'done' then '' else p.next_step end,
      'my_part', p.my_part, 'team_part', p.team_part,
      'author', coalesce((select display_name from public.profiles where id = p.owner_id), ''),
      'course', coalesce((select course from public.profiles where id = p.owner_id), ''),
      'team', coalesce((select jsonb_agg(f.display_name order by t.joined_at) from public.project_members t join public.profiles f on f.id = t.user_id
        where t.project_id = p.id and f.display_name <> ''), '[]'::jsonb),
      'cover', (select m.id from public.media m join public.entries e on e.id = m.entry_id
                where m.id = p.cover_media_id and not e.is_private),
      'entries', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', e.id, 'kind', e.kind, 'body', e.body, 'happened_on', e.happened_on,
          'solves_id', (select s.id from public.entries s where s.id = e.solves_id and not s.is_private),
          'photos', coalesce((
            select jsonb_agg(jsonb_build_object('id', m.id, 'width', m.width, 'height', m.height) order by m.position)
            from public.media m where m.entry_id = e.id), '[]'::jsonb)
        ) order by e.happened_on, e.created_at)
        from public.entries e where e.project_id = p.id and not e.is_private), '[]'::jsonb),
      'parts', coalesce((select jsonb_agg(jsonb_build_object('name', x.name, 'url', x.url, 'quantity', x.quantity) order by x.created_at)
        from public.parts x where x.project_id = p.id and x.have), '[]'::jsonb),
      'links', coalesce((select jsonb_agg(jsonb_build_object('label', x.label, 'url', x.url) order by x.created_at)
        from public.links x where x.project_id = p.id), '[]'::jsonb)
    )
  into v from public.projects p where p.id = p_project;
  return v;
end $$;

-- Names of the people in your team projects. Profiles themselves, and emails, stay private.
-- "left" is someone who has gone but whose entries stay.
create function public.team_people() returns jsonb
language sql stable security definer set search_path = '' as $$
  with mine as (select id, owner_id from public.projects where id in (select private.my_projects())),
  people as (
    select m.project_id, m.user_id, 'member' as role, m.joined_at as since from public.project_members m join mine on mine.id = m.project_id
    union all
    select e.project_id, e.author_id, 'left', min(e.created_at) from public.entries e join mine on mine.id = e.project_id
      where not e.is_private and e.author_id is not null and e.author_id <> mine.owner_id
        and not exists (select 1 from public.project_members m where m.project_id = e.project_id and m.user_id = e.author_id)
      group by e.project_id, e.author_id
  ),
  everyone as (
    select id as project_id, owner_id as user_id, 'owner' as role, null::timestamptz as since from mine where id in (select project_id from people)
    union all select * from people
  )
  select coalesce(jsonb_agg(jsonb_build_object('project_id', x.project_id, 'user_id', x.user_id, 'name', coalesce(f.display_name, ''), 'role', x.role)
    order by x.since nulls first), '[]'::jsonb)
  from everyone x left join public.profiles f on f.id = x.user_id;
$$;

-- Invites. Only the fingerprint of a link is kept.
create function private.fingerprint(p_token text) returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
$$;
create function public.create_invite(p_project uuid) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare v_token text;
begin
  if not private.is_owner(p_project) then raise exception 'Project not found'; end if;
  -- two random v4 ids: 244 random bits from the database's secure generator
  v_token := rtrim(translate(encode(decode(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'hex'), 'base64'), '+/', '-_'), '=');
  delete from private.project_invites where expires_at < now();
  insert into private.project_invites (token_hash, project_id) values (private.fingerprint(v_token), p_project);
  return v_token;
end $$;
create function public.stop_invites(p_project uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_owner(p_project) then raise exception 'Project not found'; end if;
  delete from private.project_invites where project_id = p_project;
end $$;
-- Signed-in people only. The same empty answer for wrong, expired and stopped links.
create function public.peek_invite(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('title', p.title, 'owner', coalesce(f.display_name, ''),
    'joined', case when p.id in (select private.my_projects()) then p.id end)
  from private.project_invites i join public.projects p on p.id = i.project_id left join public.profiles f on f.id = p.owner_id
  where i.token_hash = private.fingerprint(p_token) and i.expires_at > now() and (select auth.uid()) is not null;
$$;
create function public.join_project(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := (select auth.uid()); v_project uuid; v_owner uuid;
begin
  if v_me is null then raise exception 'Sign in first'; end if;
  select project_id into v_project from private.project_invites where token_hash = private.fingerprint(p_token);
  -- lock the project, then look at the invite again, so a reset or a full team can't be raced
  select owner_id into v_owner from public.projects where id = v_project for update;
  if not found or not exists (select 1 from private.project_invites where token_hash = private.fingerprint(p_token) and expires_at > now()) then
    raise exception 'This invite link no longer works';
  end if;
  if v_owner = v_me or exists (select 1 from public.project_members where project_id = v_project and user_id = v_me) then return v_project; end if;
  if (select count(*) from public.project_members where project_id = v_project) >= 19 then raise exception 'This team is full'; end if;
  insert into public.project_members (project_id, user_id) values (v_project, v_me);
  return v_project;
end $$;
-- The owner removes someone, or you leave. Removing someone also stops every link, or they could walk back in.
create function public.remove_member(p_project uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_owner boolean := private.is_owner(p_project);
begin
  if not v_owner and p_user is distinct from (select auth.uid()) then raise exception 'Project not found'; end if;
  perform 1 from public.projects where id = p_project for update;
  delete from public.project_members where project_id = p_project and user_id = p_user;
  update public.steps set claimed_by = null where project_id = p_project and claimed_by = p_user;
  if v_owner then delete from private.project_invites where project_id = p_project; end if;
end $$;
create function public.hand_over(p_project uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.projects where id = p_project and owner_id = (select auth.uid()) for update;
  if not found then raise exception 'Project not found'; end if;
  delete from public.project_members where project_id = p_project and user_id = p_user;
  if not found then raise exception 'That person is not in this project'; end if;
  insert into public.project_members (project_id, user_id) values (p_project, (select auth.uid()));
  update public.projects set owner_id = p_user where id = p_project;
  delete from private.project_invites where project_id = p_project;
end $$;
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := (select auth.uid());
begin
  perform 1 from public.projects where owner_id = v_me for update;
  if exists (select 1 from public.projects p join public.project_members m on m.project_id = p.id where p.owner_id = v_me) then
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

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.my_projects(), private.is_owner(uuid), private.photo_access(text, text, boolean) to authenticated;
revoke all on function public.share_project(uuid, uuid), public.team_people(), public.create_invite(uuid), public.stop_invites(uuid),
  public.peek_invite(text), public.join_project(text), public.remove_member(uuid, uuid), public.hand_over(uuid, uuid) from public, anon, authenticated;
grant execute on function public.share_project(uuid, uuid), public.team_people(), public.create_invite(uuid), public.stop_invites(uuid),
  public.peek_invite(text), public.join_project(text), public.remove_member(uuid, uuid), public.hand_over(uuid, uuid) to authenticated;
