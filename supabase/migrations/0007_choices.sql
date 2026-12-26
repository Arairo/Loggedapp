-- Choices and their reasons in the log, and two questions for a finished project.
-- Run once in the Supabase SQL editor, after 0006_recently_deleted.sql. Running it twice does no harm.
begin;

-- A choice is an entry like any other. "body" is what you picked, so covers, privacy and search work for it already.
alter table public.entries drop constraint if exists entries_kind_check;
alter table public.entries add constraint entries_kind_check check (kind in ('update', 'problem', 'fix', 'choice'));
alter table public.entries
  add column if not exists why text not null default '' check (char_length(why) <= 2000),
  add column if not exists other text not null default '' check (char_length(other) <= 2000);
grant insert (why, other), update (why, other) on public.entries to authenticated;

alter table public.projects
  add column if not exists result text not null default '' check (char_length(result) <= 1000),
  add column if not exists lesson text not null default '' check (char_length(lesson) <= 1000);
grant update (result, lesson) on public.projects to authenticated;

-- Same as before, plus the reason and what else you thought about. The old one goes first, or there would be two.
drop function if exists public.add_entry(uuid, text, text, date, uuid, jsonb, boolean, boolean);
create or replace function public.add_entry(
  p_project uuid, p_body text, p_kind text, p_happened_on date, p_solves uuid, p_photos jsonb,
  p_private boolean default false, p_start boolean default true, p_why text default '', p_other text default ''
) returns uuid
language plpgsql set search_path = '' as $$
declare v_id uuid;
begin
  if btrim(coalesce(p_body, '')) = '' and jsonb_array_length(coalesce(p_photos, '[]')) = 0 then
    raise exception 'Add a photo or a note first';
  end if;
  insert into public.entries (project_id, body, kind, happened_on, solves_id, is_private, why, other)
  values (p_project, btrim(coalesce(p_body, '')), p_kind, p_happened_on, p_solves, p_private, btrim(coalesce(p_why, '')), btrim(coalesce(p_other, '')))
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

revoke all on function public.add_entry(uuid, text, text, date, uuid, jsonb, boolean, boolean, text, text) from public, anon;
grant execute on function public.add_entry(uuid, text, text, date, uuid, jsonb, boolean, boolean, text, text) to authenticated;

-- Same as before, plus those words.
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
      'my_part', p.my_part, 'team_part', p.team_part, 'result', p.result, 'lesson', p.lesson,
      'author', coalesce((select display_name from public.profiles where id = p.owner_id), ''),
      'course', coalesce((select course from public.profiles where id = p.owner_id), ''),
      'team', coalesce((select jsonb_agg(f.display_name order by t.joined_at) from public.project_members t join public.profiles f on f.id = t.user_id
        where t.project_id = p.id and f.display_name <> ''), '[]'::jsonb),
      'cover', (select m.id from public.media m join public.entries e on e.id = m.entry_id
                where m.id = p.cover_media_id and not e.is_private),
      'entries', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', e.id, 'kind', e.kind, 'body', e.body, 'why', e.why, 'other', e.other, 'happened_on', e.happened_on,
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
