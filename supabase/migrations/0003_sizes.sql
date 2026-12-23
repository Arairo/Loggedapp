-- How big a project's block is on the home page.
-- Run once in the Supabase SQL editor, after 0002_new_design.sql.

-- Empty means you haven't chosen, so Logged picks: the project you touched last is large.
alter table public.projects add column size text check (size in ('S', 'M', 'L'));
grant update (size) on public.projects to authenticated;

-- Changing only the size is not work on the project: it must not reorder your list
-- or make a shared page look out of date.
drop trigger projects_updated on public.projects;
create trigger projects_updated before update on public.projects
  for each row when (old.size is not distinct from new.size) execute function public.set_updated_at();
