create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  student_id text,
  role text not null default 'Student'
    check (role in ('Student', 'Professor')),
  contact_number text,
  college_program text,
  year_level text default '1st Year',
  avatar_theme text default 'purple',
  push_notifications boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  avatar_type text default 'preset',
  avatar_url text
);

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  course_code text not null,
  title text not null,
  description text,
  professor_id uuid references public.profiles(id),
  created_at timestamptz default now()
);

create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  progress_percent integer default 0
    check (progress_percent between 0 and 100),
  enrolled_at timestamptz default now(),
  unique (user_id, course_id)
);

create table if not exists public.learning_materials (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  file_url text not null,
  file_path text not null,
  file_type text not null
    check (file_type in ('PDF', 'PPT', 'PPTX', 'DOC', 'DOCX', 'JPG', 'PNG')),
  uploader_id uuid not null references public.profiles(id),
  course_id uuid references public.courses(id) on delete cascade,
  created_at timestamptz default now()
);

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  action_text text not null,
  material_id uuid references public.learning_materials(id) on delete set null,
  created_at timestamptz default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  is_read boolean default false,
  created_at timestamptz default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text := coalesce(new.raw_user_meta_data->>'role', 'Student');
begin
  if requested_role not in ('Student', 'Professor') then
    requested_role := 'Student';
  end if;

  insert into public.profiles (
    id,
    full_name,
    email,
    student_id,
    role
  )
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.email,
    new.raw_user_meta_data->>'student_id',
    requested_role
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    email = excluded.email,
    student_id = coalesce(excluded.student_id, public.profiles.student_id);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.enrollments enable row level security;
alter table public.learning_materials enable row level security;
alter table public.activities enable row level security;
alter table public.notifications enable row level security;

drop policy if exists "Users can view profiles" on public.profiles;
create policy "Users can view profiles"
on public.profiles for select
to authenticated
using (true);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
on public.profiles for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

drop policy if exists "Authenticated users can view courses" on public.courses;
create policy "Authenticated users can view courses"
on public.courses for select
to authenticated
using (true);

drop policy if exists "Professors can manage own courses" on public.courses;
create policy "Professors can manage own courses"
on public.courses for all
to authenticated
using (
  professor_id = auth.uid()
  and exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'Professor'
  )
)
with check (
  professor_id = auth.uid()
  and exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'Professor'
  )
);

drop policy if exists "Users can view own enrollments" on public.enrollments;
create policy "Users can view own enrollments"
on public.enrollments for select
to authenticated
using (
  user_id = auth.uid()
  or exists (
    select 1 from public.courses c
    where c.id = course_id and c.professor_id = auth.uid()
  )
);

drop policy if exists "Users can manage own enrollments" on public.enrollments;
create policy "Users can manage own enrollments"
on public.enrollments for all
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "Authenticated users can view materials" on public.learning_materials;
create policy "Authenticated users can view materials"
on public.learning_materials for select
to authenticated
using (true);

drop policy if exists "Professors can manage own materials" on public.learning_materials;
create policy "Professors can manage own materials"
on public.learning_materials for all
to authenticated
using (
  uploader_id = auth.uid()
  and exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'Professor'
  )
)
with check (
  uploader_id = auth.uid()
  and exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'Professor'
  )
);

drop policy if exists "Users can view own activities" on public.activities;
create policy "Users can view own activities"
on public.activities for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "Users can create own activities" on public.activities;
create policy "Users can create own activities"
on public.activities for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists "Users can view own notifications" on public.notifications;
create policy "Users can view own notifications"
on public.notifications for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "Users can update own notifications" on public.notifications;
create policy "Users can update own notifications"
on public.notifications for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do update set public = true;

drop policy if exists "Anyone can view avatars" on storage.objects;
create policy "Anyone can view avatars"
on storage.objects for select
using (bucket_id = 'avatars');

drop policy if exists "Users can upload avatars" on storage.objects;
create policy "Users can upload avatars"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Users can update own avatars" on storage.objects;
create policy "Users can update own avatars"
on storage.objects for update
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);
