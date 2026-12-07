-- Nikaasi Live: database schema
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste this file > Run.
-- Safe to re-run: every object is created only if it does not exist yet.
--
-- Privacy model
--  * Every table has row level security on. Only logged-in team members listed in
--    public.admins can read or change anything.
--  * Clients never query tables. Their link calls get_tracking(token), which returns
--    only that project (or that client's stores) and only the fields shown on the link.
--  * Nothing about prices, rates or vendors is stored here at all.

create extension if not exists pgcrypto;

-- ---------- tables ----------
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text,
  created_at timestamptz not null default now()
);

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  token text not null unique default encode(gen_random_bytes(16), 'hex'),
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients(id) on delete set null,
  name text not null,
  address text,
  handover_date date,
  pm_name text,
  pm_phone text,
  token text not null unique default encode(gen_random_bytes(16), 'hex'),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.stages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  position int not null,
  name text not null,
  planned_date date,
  actual_date date,
  unique (project_id, position)
);

create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  path text not null,
  note text,
  taken_at timestamptz not null default now()
);

create table if not exists public.pending_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  side text not null check (side in ('client', 'us')),
  title text not null,
  due_date date,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  path text not null,
  created_at timestamptz not null default now()
);

create index if not exists photos_project_idx on public.photos (project_id, taken_at desc);
create index if not exists pending_project_idx on public.pending_items (project_id);
create index if not exists documents_project_idx on public.documents (project_id);
create index if not exists projects_client_idx on public.projects (client_id);

-- ---------- helpers ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- every new project starts with the ten standard stages
create or replace function public.add_default_stages() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.stages (project_id, position, name)
  select new.id, s.pos, s.name
  from (values
    (1, 'Site survey'), (2, 'Drawings approved'), (3, 'Quote approved'),
    (4, 'Material and production'), (5, 'Civil work'), (6, 'Fixtures and furniture'),
    (7, 'Signage'), (8, 'MEP'), (9, 'Quality check'), (10, 'Handover')
  ) as s(pos, name);
  return new;
end $$;

drop trigger if exists projects_default_stages on public.projects;
create trigger projects_default_stages after insert on public.projects
  for each row execute function public.add_default_stages();

-- any change to a project's stages, photos, pending items or documents marks it as updated
create or replace function public.touch_project() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.projects set updated_at = now()
  where id = coalesce(new.project_id, old.project_id);
  return coalesce(new, old);
end $$;

drop trigger if exists stages_touch on public.stages;
create trigger stages_touch after insert or update or delete on public.stages for each row execute function public.touch_project();
drop trigger if exists photos_touch on public.photos;
create trigger photos_touch after insert or update or delete on public.photos for each row execute function public.touch_project();
drop trigger if exists pending_touch on public.pending_items;
create trigger pending_touch after insert or update or delete on public.pending_items for each row execute function public.touch_project();
drop trigger if exists documents_touch on public.documents;
create trigger documents_touch after insert or update or delete on public.documents for each row execute function public.touch_project();

create or replace function public.projects_set_updated() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
drop trigger if exists projects_updated on public.projects;
create trigger projects_updated before update on public.projects for each row execute function public.projects_set_updated();

-- ---------- row level security: team only ----------
alter table public.admins enable row level security;
alter table public.clients enable row level security;
alter table public.projects enable row level security;
alter table public.stages enable row level security;
alter table public.photos enable row level security;
alter table public.pending_items enable row level security;
alter table public.documents enable row level security;

drop policy if exists admins_self on public.admins;
create policy admins_self on public.admins for select to authenticated using (user_id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['clients','projects','stages','photos','pending_items','documents'] loop
    execute format('drop policy if exists team_all on public.%I', t);
    execute format('create policy team_all on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- ---------- what a client link can see ----------
create or replace function public.project_summary(p public.projects) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'token', p.token,
    'name', p.name,
    'address', p.address,
    'handover_date', p.handover_date,
    'done', (select count(*) from public.stages s where s.project_id = p.id and s.actual_date is not null),
    'total', (select count(*) from public.stages s where s.project_id = p.id),
    'current', (select s.name from public.stages s where s.project_id = p.id and s.actual_date is null order by s.position limit 1),
    'updated_at', p.updated_at
  );
$$;

create or replace function public.get_tracking(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  c public.clients;
  p public.projects;
begin
  if p_token is null or length(p_token) < 16 then return null; end if;

  select * into c from public.clients where token = p_token;
  if found then
    return jsonb_build_object(
      'type', 'client',
      'client', jsonb_build_object('name', c.name),
      'pm', (select jsonb_build_object('name', pm_name, 'phone', pm_phone) from public.projects
             where client_id = c.id and not archived and pm_name is not null order by created_at limit 1),
      'pending', coalesce((select jsonb_agg(jsonb_build_object('project', pr.name, 'title', i.title, 'due_date', i.due_date) order by i.due_date nulls last)
                           from public.pending_items i join public.projects pr on pr.id = i.project_id
                           where pr.client_id = c.id and not pr.archived and i.side = 'client' and not i.done), '[]'::jsonb),
      'projects', coalesce((select jsonb_agg(public.project_summary(pr) order by pr.handover_date nulls last)
                            from public.projects pr where pr.client_id = c.id and not pr.archived), '[]'::jsonb)
    );
  end if;

  select * into p from public.projects where token = p_token and not archived;
  if found then
    return jsonb_build_object(
      'type', 'project',
      'group_token', (select token from public.clients where id = p.client_id
                      and (select count(*) from public.projects x where x.client_id = p.client_id and not x.archived) > 1),
      'project', public.project_summary(p) || jsonb_build_object('pm_name', p.pm_name, 'pm_phone', p.pm_phone),
      'stages', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'planned', planned_date, 'actual', actual_date) order by position)
                          from public.stages where project_id = p.id), '[]'::jsonb),
      'photos', coalesce((select jsonb_agg(jsonb_build_object('path', path, 'note', note, 'taken_at', taken_at) order by taken_at desc)
                          from (select * from public.photos where project_id = p.id order by taken_at desc limit 60) ph), '[]'::jsonb),
      'pending', coalesce((select jsonb_agg(jsonb_build_object('side', side, 'title', title, 'due_date', due_date) order by due_date nulls last)
                           from public.pending_items where project_id = p.id and not done), '[]'::jsonb),
      'documents', coalesce((select jsonb_agg(jsonb_build_object('title', title, 'path', path) order by created_at)
                             from public.documents where project_id = p.id), '[]'::jsonb)
    );
  end if;

  return null;
end $$;

revoke all on function public.get_tracking(text) from public;
grant execute on function public.get_tracking(text) to anon, authenticated;
revoke all on function public.project_summary(public.projects) from public, anon, authenticated;
alter function public.projects_set_updated() set search_path = public;
revoke execute on function public.add_default_stages() from public, anon, authenticated;
revoke execute on function public.touch_project() from public, anon, authenticated;
revoke execute on function public.projects_set_updated() from public, anon, authenticated;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------- file storage ----------
-- Photos and documents go in a bucket whose files open only by their exact,
-- unguessable address (no one can list the bucket). Only the team can upload or delete.
insert into storage.buckets (id, name, public)
values ('live', 'live', true)
on conflict (id) do nothing;

drop policy if exists live_team_select on storage.objects;
create policy live_team_select on storage.objects for select to authenticated using (bucket_id = 'live' and public.is_admin());
drop policy if exists live_team_insert on storage.objects;
create policy live_team_insert on storage.objects for insert to authenticated with check (bucket_id = 'live' and public.is_admin());
drop policy if exists live_team_update on storage.objects;
create policy live_team_update on storage.objects for update to authenticated using (bucket_id = 'live' and public.is_admin());
drop policy if exists live_team_delete on storage.objects;
create policy live_team_delete on storage.objects for delete to authenticated using (bucket_id = 'live' and public.is_admin());

-- ---------- add your team ----------
-- 1. Dashboard > Authentication > Users > Add user > Create new user (tick "Auto confirm user").
--    Each person sets or receives their own password.
-- 2. Dashboard > Authentication > Sign In / Providers: turn OFF "Allow new users to sign up".
-- 3. Give each of them admin access (change the emails):
-- insert into public.admins (user_id, name)
-- select id, 'Nikhil Khanna' from auth.users where email = 'nikhil@nikaasiventures.com'
-- on conflict do nothing;
