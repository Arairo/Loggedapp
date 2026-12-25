-- Short videos in the log, next to the photos.
-- Run once in the Supabase SQL editor, after 0004_teams.sql. Running it twice does no harm.
begin;

-- A video is a photo row with a length. "abc.jpg" is its still picture and "abc.mp4" the video itself,
-- so covers, grids and every privacy rule for photos work for videos without being written twice.
alter table public.media add column if not exists seconds int check (seconds between 1 and 60);
grant insert (seconds) on public.media to authenticated;

-- Both stores take MP4 now. A 30 second video is about 6 MB, so 15 MB leaves room and still stops huge files.
update storage.buckets set file_size_limit = 15728640, allowed_mime_types = array['image/jpeg', 'video/mp4']
where id in ('project-photos', 'shared-photos');

-- Same as before, except that a video file is exactly as visible as its still picture.
create or replace function private.photo_access(p_name text, p_uploader text, p_remove boolean) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := (select auth.uid()); v_path text := regexp_replace(p_name, '(-s\.jpg|\.mp4)$', '.jpg'); v_project uuid; e record;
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

-- Same as before, plus a video's length.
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
  insert into public.media (project_id, entry_id, path, width, height, position, seconds)
  select p_project, v_id, x.value ->> 'path', (x.value ->> 'width')::int, (x.value ->> 'height')::int, x.ordinality::int, (x.value ->> 'seconds')::int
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

-- Same as before, plus a video's length.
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
            select jsonb_agg(jsonb_build_object('id', m.id, 'width', m.width, 'height', m.height, 'seconds', m.seconds) order by m.position)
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

commit;
