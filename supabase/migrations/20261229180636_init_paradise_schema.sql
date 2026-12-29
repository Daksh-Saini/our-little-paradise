-- Migration: init_paradise_schema
-- Creates:
--   1. public.todos           (connection-verification table requested during setup; can be dropped anytime)
--   2. public.island_photos   (metadata for 2-player Photo Booth keepsakes)
--   3. storage bucket         (private 'island-photos' bucket with owner write + shared authenticated read)

-- ---------------------------------------------------------------------------
-- 1. Connection verification table (public.todos)
-- ---------------------------------------------------------------------------
create table if not exists public.todos (
  id bigint generated always as identity primary key,
  title text not null,
  created_at timestamptz not null default now()
);

alter table public.todos enable row level security;

drop policy if exists "Anyone can read todos" on public.todos;
create policy "Anyone can read todos"
  on public.todos
  for select
  to anon, authenticated
  using (true);

grant select on table public.todos to anon, authenticated;

insert into public.todos (title)
select 'Welcome to Our Little Paradise — New Year!'
where not exists (select 1 from public.todos);

-- ---------------------------------------------------------------------------
-- 2. Shared 2-Player Photo Booth Gallery (public.island_photos)
-- ---------------------------------------------------------------------------
create table if not exists public.island_photos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  room_code text not null default 'SOLO' check (char_length(room_code) between 1 and 24),
  storage_path text not null unique,
  caption text not null default '' check (char_length(caption) <= 180),
  players text[] not null default '{}',
  frame_style text not null default 'polaroid' check (frame_style in ('polaroid', 'postcard', 'film')),
  is_shared boolean not null default true,
  taken_at timestamptz not null default now()
);

create index if not exists island_photos_room_taken_idx
  on public.island_photos (room_code, taken_at desc);

create index if not exists island_photos_owner_idx
  on public.island_photos (owner_id);

alter table public.island_photos enable row level security;

grant select, insert, update, delete on table public.island_photos to authenticated;

drop policy if exists "Authenticated can read own or shared photos" on public.island_photos;
create policy "Authenticated can read own or shared photos"
  on public.island_photos
  for select
  to authenticated
  using ((select auth.uid()) = owner_id or is_shared = true);

drop policy if exists "Owners can insert their own photos" on public.island_photos;
create policy "Owners can insert their own photos"
  on public.island_photos
  for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Owners can update their own photos" on public.island_photos;
create policy "Owners can update their own photos"
  on public.island_photos
  for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Owners can delete their own photos" on public.island_photos;
create policy "Owners can delete their own photos"
  on public.island_photos
  for delete
  to authenticated
  using ((select auth.uid()) = owner_id);

-- ---------------------------------------------------------------------------
-- 3. Private Storage bucket for Photo Booth snapshots ('island-photos')
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('island-photos', 'island-photos', false, 5242880, array['image/png', 'image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "Authenticated can read own or shared island photos" on storage.objects;
create policy "Authenticated can read own or shared island photos"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'island-photos'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (
        select 1
        from public.island_photos p
        where p.storage_path = storage.objects.name
          and p.is_shared = true
      )
    )
  );

drop policy if exists "Owners can upload island photos" on storage.objects;
create policy "Owners can upload island photos"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'island-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Owners can update island photos" on storage.objects;
create policy "Owners can update island photos"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'island-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'island-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Owners can delete island photos" on storage.objects;
create policy "Owners can delete island photos"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'island-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
