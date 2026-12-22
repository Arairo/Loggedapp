-- Paused projects, plan steps, part quantities, leftovers, and "Only me" while adding.
-- Run once in the Supabase SQL editor, after 0001_start.sql.

alter table public.projects drop constraint projects_status_check;
alter table public.projects add constraint projects_status_check check (status in ('idea', 'building', 'paused', 'done'));
alter table public.projects
  add column leftovers text not null default '' check (char_length(leftovers) <= 300),
  add column leftovers_path text,
  add constraint projects_leftovers_path_check check (leftovers_path ~ ('^' || id::text || '/[0-9a-f-]{36}\.jpg$'));
alter table public.parts
  add column quantity int not null default 1 check (quantity between 1 and 9999),
  add column have boolean not null default true;
alter table public.profiles add column course text not null default '' check (char_length(course) <= 80);

create table public.steps (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 500),
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.steps (project_id);
create trigger steps_touch after insert or update or delete on public.steps
  for each row execute function public.touch_project();

alter table public.steps enable row level security;
create policy project_steps on public.steps for all to authenticated
  using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));

revoke all on public.steps from public, anon, authenticated;
grant select, delete on public.steps to authenticated;
grant insert (project_id, name, done), update (name, done) on public.steps to authenticated;
grant update (leftovers, leftovers_path) on public.projects to authenticated;
grant insert (quantity, have), update (quantity, have) on public.parts to authenticated;
grant insert (course), update (course) on public.profiles to authenticated;
grant insert (is_private) on public.entries to authenticated;

-- Same as before, plus "Only me" from the start. p_start is false when adding a sketch to an idea.
drop function public.add_entry(uuid, text, text, date, uuid, jsonb);
create function public.add_entry(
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
  where p.id = p_project and not p.cover_chosen and not exists (
    select 1 from public.media m join public.entries e on e.id = m.entry_id
    where m.id = p.cover_media_id and e.happened_on > p_happened_on);
  -- logging work on an idea or a paused project means you are building it
  if p_start then
    update public.projects set status = 'building' where id = p_project and status in ('idea', 'paused');
  end if;
  return v_id;
end $$;

-- What a visitor would see. Used by the preview and by sharing, so the two can never differ.
create function public.preview_shared_project(p_project uuid) returns jsonb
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

create or replace function public.share_project(p_project uuid, p_folder uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_slug text; v_snapshot jsonb;
begin
  v_snapshot := public.preview_shared_project(p_project) || jsonb_build_object('folder', p_folder); -- checks access first
  select coalesce(p.slug,
      coalesce(nullif(btrim(left(regexp_replace(lower(p.title), '[^a-z0-9]+', '-', 'g'), 40), '-'), ''), 'project')
      || '-' || left(replace(gen_random_uuid()::text, '-', ''), 12))
  into v_slug from public.projects p where p.id = p_project;
  update public.projects set slug = v_slug, shared = v_snapshot, shared_at = now() where id = p_project;
  return v_slug;
end $$;

-- Removes the signed-in person and, with them, everything they wrote. The app deletes their photos first.
create function public.delete_my_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = (select auth.uid());
$$;

revoke all on function
  public.add_entry(uuid, text, text, date, uuid, jsonb, boolean, boolean),
  public.preview_shared_project(uuid), public.delete_my_account()
  from public, anon, authenticated;
grant execute on function
  public.add_entry(uuid, text, text, date, uuid, jsonb, boolean, boolean),
  public.preview_shared_project(uuid), public.delete_my_account()
  to authenticated;
