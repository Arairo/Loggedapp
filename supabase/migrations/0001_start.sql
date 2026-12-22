-- Logged: tables, privacy rules and photo storage.
-- Run once in the Supabase SQL editor on a new project.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  created_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  summary text not null default '' check (char_length(summary) <= 300),
  status text not null default 'building' check (status in ('idea', 'building', 'done')),
  next_step text not null default '' check (char_length(next_step) <= 500),
  plan text not null default '' check (char_length(plan) <= 20000),
  my_part text not null default '' check (char_length(my_part) <= 2000),
  team_part text not null default '' check (char_length(team_part) <= 2000),
  cover_media_id uuid,
  cover_chosen boolean not null default false, -- until you choose one, the newest photo is the cover
  slug text unique,
  shared jsonb,
  shared_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.projects (owner_id);

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  author_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null default 'update' check (kind in ('update', 'problem', 'fix')),
  body text not null default '' check (char_length(body) <= 5000),
  happened_on date not null default current_date,
  solves_id uuid,
  is_private boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, project_id),
  -- a fix can only solve a problem in the same project
  foreign key (solves_id, project_id) references public.entries (id, project_id) on delete set null (solves_id)
);
create index on public.entries (project_id, happened_on);
create index on public.entries (solves_id);

create table public.media (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  entry_id uuid not null,
  path text not null unique check (path ~ ('^' || project_id::text || '/[0-9a-f-]{36}\.jpg$')),
  width int not null default 0,
  height int not null default 0,
  position int not null default 0,
  created_at timestamptz not null default now(),
  unique (id, project_id),
  foreign key (entry_id, project_id) references public.entries (id, project_id) on delete cascade
);
create index on public.media (project_id);
create index on public.media (entry_id);

alter table public.projects
  add foreign key (cover_media_id, id) references public.media (id, project_id) on delete set null (cover_media_id);

create table public.parts (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  note text not null default '' check (char_length(note) <= 500),
  url text check (url ~* '^https?://' and char_length(url) <= 2000),
  created_at timestamptz not null default now()
);
create index on public.parts (project_id);

create table public.links (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 120),
  url text not null check (url ~* '^https?://' and char_length(url) <= 2000),
  created_at timestamptz not null default now()
);
create index on public.links (project_id);

-- Who may open a project. Team access will be added here and nowhere else.
create function public.can_access_project(p_project uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.projects
    where id = p_project and owner_id = (select auth.uid())
  );
$$;

create function public.can_access_photo(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when p_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'
    then public.can_access_project(split_part(p_path, '/', 1)::uuid)
    else false
  end;
$$;

-- Keep "last changed" right, so the app knows when a shared page is out of date.
create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger projects_updated before update on public.projects
  for each row execute function public.set_updated_at();
create trigger entries_updated before update on public.entries
  for each row execute function public.set_updated_at();

create function public.touch_project() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.projects set updated_at = now()
  where id = case when tg_op = 'DELETE' then old.project_id else new.project_id end;
  return null;
end $$;
create trigger entries_touch after insert or update or delete on public.entries
  for each row execute function public.touch_project();
create trigger media_touch after insert or update or delete on public.media
  for each row execute function public.touch_project();
create trigger parts_touch after insert or update or delete on public.parts
  for each row execute function public.touch_project();
create trigger links_touch after insert or update or delete on public.links
  for each row execute function public.touch_project();

-- Save an entry and its photos together, or not at all.
create function public.add_entry(
  p_project uuid, p_body text, p_kind text, p_happened_on date, p_solves uuid, p_photos jsonb
) returns uuid
language plpgsql set search_path = '' as $$
declare v_id uuid;
begin
  if btrim(coalesce(p_body, '')) = '' and jsonb_array_length(coalesce(p_photos, '[]')) = 0 then
    raise exception 'Add a photo or a note first';
  end if;
  insert into public.entries (project_id, body, kind, happened_on, solves_id)
  values (p_project, btrim(coalesce(p_body, '')), p_kind, p_happened_on, p_solves)
  returning id into v_id;
  insert into public.media (project_id, entry_id, path, width, height, position)
  select p_project, v_id, x.value ->> 'path', (x.value ->> 'width')::int, (x.value ->> 'height')::int, x.ordinality::int
  from jsonb_array_elements(coalesce(p_photos, '[]')) with ordinality as x;
  update public.projects p set cover_media_id = new_photo.id
  from (select id from public.media where entry_id = v_id order by position desc limit 1) new_photo
  where p.id = p_project and not p.cover_chosen and not exists (
    select 1 from public.media m join public.entries e on e.id = m.entry_id
    where m.id = p.cover_media_id and e.happened_on > p_happened_on);
  -- logging work on an idea means you have started building it
  update public.projects set status = 'building' where id = p_project and status = 'idea';
  return v_id;
end $$;

-- Freeze a public copy. Only this function can write the shared columns.
create function public.share_project(p_project uuid, p_folder uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_slug text; v_snapshot jsonb;
begin
  if not public.can_access_project(p_project) then
    raise exception 'Project not found';
  end if;
  select coalesce(p.slug,
      coalesce(nullif(btrim(left(regexp_replace(lower(p.title), '[^a-z0-9]+', '-', 'g'), 40), '-'), ''), 'project')
      || '-' || left(replace(gen_random_uuid()::text, '-', ''), 12)),
    jsonb_build_object(
      'folder', p_folder,
      'title', p.title, 'summary', p.summary, 'status', p.status, 'plan', p.plan,
      'next_step', p.next_step, 'my_part', p.my_part, 'team_part', p.team_part,
      'author', coalesce((select display_name from public.profiles where id = p.owner_id), ''),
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
      'parts', coalesce((select jsonb_agg(jsonb_build_object('name', x.name, 'url', x.url) order by x.created_at)
        from public.parts x where x.project_id = p.id), '[]'::jsonb),
      'links', coalesce((select jsonb_agg(jsonb_build_object('label', x.label, 'url', x.url) order by x.created_at)
        from public.links x where x.project_id = p.id), '[]'::jsonb)
    )
  into v_slug, v_snapshot
  from public.projects p where p.id = p_project;
  update public.projects set slug = v_slug, shared = v_snapshot, shared_at = now() where id = p_project;
  return v_slug;
end $$;

create function public.stop_sharing(p_project uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_access_project(p_project) then
    raise exception 'Project not found';
  end if;
  update public.projects set shared = null, shared_at = null where id = p_project;
end $$;

-- The one thing a signed-out visitor can read.
create function public.get_shared_project(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select shared || jsonb_build_object('project_id', id, 'shared_at', shared_at)
  from public.projects where slug = p_slug and shared is not null;
$$;

-- Privacy rules
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.entries enable row level security;
alter table public.media enable row level security;
alter table public.parts enable row level security;
alter table public.links enable row level security;

create policy own_profile on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy own_projects on public.projects for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy project_entries on public.entries for all to authenticated
  using (public.can_access_project(project_id))
  with check (public.can_access_project(project_id) and author_id = (select auth.uid()));
create policy project_media on public.media for all to authenticated
  using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));
create policy project_parts on public.parts for all to authenticated
  using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));
create policy project_links on public.links for all to authenticated
  using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));

-- Start from nothing, then allow only what the app needs, column by column.
revoke all on public.profiles, public.projects, public.entries, public.media, public.parts, public.links
  from public, anon, authenticated;
grant select on public.profiles, public.projects, public.entries, public.media, public.parts, public.links to authenticated;
grant delete on public.projects, public.entries, public.media, public.parts, public.links to authenticated;
grant insert (id, display_name), update (id, display_name) on public.profiles to authenticated;
grant insert (title, summary, status),
  update (title, summary, status, next_step, plan, my_part, team_part, cover_media_id, cover_chosen) on public.projects to authenticated;
grant insert (project_id, kind, body, happened_on, solves_id),
  update (body, happened_on, is_private) on public.entries to authenticated;
grant insert (project_id, entry_id, path, width, height, position) on public.media to authenticated;
grant insert (project_id, name, note, url), update (name, note, url) on public.parts to authenticated;
grant insert (project_id, label, url), update (label, url) on public.links to authenticated;

revoke all on function
  public.can_access_project(uuid), public.can_access_photo(text), public.set_updated_at(), public.touch_project(),
  public.add_entry(uuid, text, text, date, uuid, jsonb), public.share_project(uuid, uuid),
  public.stop_sharing(uuid), public.get_shared_project(text)
  from public, anon, authenticated;
grant execute on function
  public.can_access_project(uuid), public.can_access_photo(text),
  public.add_entry(uuid, text, text, date, uuid, jsonb), public.share_project(uuid, uuid), public.stop_sharing(uuid)
  to authenticated;
grant execute on function public.get_shared_project(text) to anon, authenticated;

-- Photos: originals are private, shared copies are public.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('project-photos', 'project-photos', false, 5242880, array['image/jpeg']),
  ('shared-photos', 'shared-photos', true, 5242880, array['image/jpeg']);

create policy logged_photos_select on storage.objects for select to authenticated
  using (bucket_id in ('project-photos', 'shared-photos') and public.can_access_photo(name));
create policy logged_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id in ('project-photos', 'shared-photos') and public.can_access_photo(name));
create policy logged_photos_delete on storage.objects for delete to authenticated
  using (bucket_id in ('project-photos', 'shared-photos') and public.can_access_photo(name));
