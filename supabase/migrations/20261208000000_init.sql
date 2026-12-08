-- Patra v1.0.0. Run once in Supabase → SQL Editor. Safe to run again.

-- ignore stale offline writes, stamp server time (the sync pull cursor)
create or replace function public.touch_row() returns trigger
language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return old;
  end if;
  new.server_modified_at := now();
  return new;
end $$;

create table if not exists public.schools (
  id uuid primary key,
  user_id uuid not null default auth.uid(),
  name text not null,
  address text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_modified_at timestamptz not null default now()
);

create table if not exists public.classes (
  id uuid primary key,
  user_id uuid not null default auth.uid(),
  school_id uuid not null,
  name text not null,
  section text not null default '',
  grade int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_modified_at timestamptz not null default now()
);

create table if not exists public.papers (
  id uuid primary key,
  user_id uuid not null default auth.uid(),
  school_id uuid not null,
  class_id uuid not null,
  subject text not null default 'अनिवार्य नेपाली',
  exam_name text not null default '',
  full_marks numeric,
  pass_marks numeric,
  "time" text not null default '',
  instructions text not null default '',
  status text not null default 'draft' check (status in ('draft','final')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_modified_at timestamptz not null default now()
);

create table if not exists public.questions (
  id uuid primary key,
  user_id uuid not null default auth.uid(),
  paper_id uuid not null,
  sort_order int not null default 0,
  group_label text check (group_label in ('क','ख','ग')),
  template_type text not null,
  content jsonb not null,
  marks numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_modified_at timestamptz not null default now()
);

-- one row per user; the app uses the same id on every device
create table if not exists public.profiles (
  id uuid not null,
  user_id uuid not null default auth.uid(),
  display_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_modified_at timestamptz not null default now(),
  primary key (user_id, id)
);

do $$
declare t text;
begin
  foreach t in array array['schools','classes','papers','questions','profiles'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format('create policy "own rows" on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('drop trigger if exists touch on public.%I', t);
    execute format('create trigger touch before insert or update on public.%I for each row execute function public.touch_row()', t);
    execute format('create index if not exists %I on public.%I (user_id, server_modified_at, id)', t || '_sync_idx', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

notify pgrst, 'reload schema';
