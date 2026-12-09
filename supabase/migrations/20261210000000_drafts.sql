-- Patra v1.2.0: drafts, scanned sets, the question bank and the AI usage limit.
-- Run in Supabase → SQL Editor before deploying. Safe to run again.

create table if not exists public.draft_projects (
  id uuid primary key,
  user_id uuid not null default auth.uid(),
  school_id uuid not null,
  class_id uuid not null,
  title text not null default '',
  kind text not null default 'full' check (kind in ('full','short','custom')),
  mode text not null default 'random' check (mode in ('random','manual')),
  target_marks numeric,
  picks jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_modified_at timestamptz not null default now()
);

create table if not exists public.question_sets (
  id uuid primary key,
  user_id uuid not null default auth.uid(),
  draft_project_id uuid not null,
  class_id uuid not null,
  set_no int not null default 1,
  source text not null default 'photo' check (source in ('qr','photo','pdf')),
  status text not null default 'new' check (status in ('new','queued','error','review','done')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_modified_at timestamptz not null default now()
);

create table if not exists public.bank_questions (
  id uuid primary key,
  user_id uuid not null default auth.uid(),
  class_id uuid not null,
  set_id uuid not null,
  slot_number int,
  group_label text check (group_label in ('क','ख','ग')),
  template_type text not null,
  content jsonb not null,
  marks numeric,
  approved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_modified_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['draft_projects','question_sets','bank_questions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format('create policy "own rows" on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('drop trigger if exists touch on public.%I', t);
    execute format('create trigger touch before insert or update on public.%I for each row execute function public.touch_row()', t);
    execute format('create index if not exists %I on public.%I (user_id, server_modified_at, id)', t || '_sync_idx', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- AI requests are counted here so one account can't burn the quota.
-- No grants: the only way in is claim_ai_call(), so the count can't be reset.
create table if not exists public.ai_usage (
  user_id uuid not null,
  at timestamptz not null default now()
);
create index if not exists ai_usage_idx on public.ai_usage (user_id, at);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

create or replace function public.claim_ai_call() returns boolean
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then return false; end if;
  perform pg_advisory_xact_lock(hashtext(me::text));
  delete from ai_usage where user_id = me and at < now() - interval '1 day';
  -- 40 an hour and 120 a day: far more than a day of scanning sets
  if (select count(*) from ai_usage where user_id = me and at > now() - interval '1 hour') >= 40
     or (select count(*) from ai_usage where user_id = me) >= 120 then
    return false;
  end if;
  insert into ai_usage (user_id) values (me);
  return true;
end $$;
revoke all on function public.claim_ai_call() from public, anon;
grant execute on function public.claim_ai_call() to authenticated;

notify pgrst, 'reload schema';
