-- Patra v1.1.0: profile picture. Run in Supabase → SQL Editor before deploying. Safe to run again.
-- The picture is a small JPEG stored as text, so it syncs and shows offline like any other field.
alter table public.profiles add column if not exists avatar text
  check (avatar is null or length(avatar) < 300000);

notify pgrst, 'reload schema';
