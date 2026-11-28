begin;

create table if not exists public.course_join_codes (
  course_id uuid primary key references public.courses(id) on delete cascade,
  join_code text not null unique
    default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))
);

alter table public.course_join_codes enable row level security;
revoke all on public.course_join_codes from public, anon, authenticated;

insert into public.course_join_codes (course_id)
select c.id
from public.courses c
on conflict (course_id) do nothing;

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'courses'
      and column_name = 'course_code'
      and is_nullable = 'NO'
  ) then
    alter table public.courses alter column course_code drop not null;
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'enrollments'
      and column_name = 'user_id'
      and is_nullable = 'NO'
  ) then
    alter table public.enrollments alter column user_id drop not null;
  end if;
end;
$$;

create or replace function public.create_course(
  requested_title text,
  requested_description text default null
)
returns table (
  course_id uuid,
  course_title text,
  course_description text,
  course_join_code text
)
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  created_course public.courses%rowtype;
  created_join_code text;
begin
  if auth.uid() is null
    or not public.has_lms_role('instructor'::public.account_role) then
    raise exception 'Only instructors can create courses'
      using errcode = '42501';
  end if;

  if nullif(trim(requested_title), '') is null
    or length(trim(requested_title)) > 200 then
    raise exception 'Course title must contain 1 to 200 characters'
      using errcode = '22023';
  end if;

  insert into public.courses (
    instructor_id,
    title,
    description,
    is_published
  )
  values (
    auth.uid(),
    trim(requested_title),
    nullif(trim(requested_description), ''),
    true
  )
  returning * into created_course;

  insert into public.course_join_codes (course_id)
  values (created_course.id)
  returning join_code into created_join_code;

  return query
  select created_course.id, created_course.title, created_course.description, created_join_code;
end;
$$;

create or replace function public.get_instructor_courses()
returns table (
  course_id uuid,
  course_title text,
  course_description text,
  course_join_code text,
  course_created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if auth.uid() is null
    or not public.has_lms_role('instructor'::public.account_role) then
    raise exception 'Only instructors can view instructor course details'
      using errcode = '42501';
  end if;

  return query
  select c.id, c.title, c.description, codes.join_code, c.created_at
  from public.courses c
  join public.course_join_codes codes on codes.course_id = c.id
  where c.instructor_id = auth.uid()
  order by c.created_at desc;
end;
$$;

create or replace function public.join_course(requested_code text)
returns table (
  course_id uuid,
  course_title text,
  course_description text
)
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  target_course public.courses%rowtype;
begin
  if auth.uid() is null
    or not public.has_lms_role('student'::public.account_role) then
    raise exception 'Only students can join courses'
      using errcode = '42501';
  end if;

  select c.* into target_course
  from public.courses c
  join public.course_join_codes codes on codes.course_id = c.id
  where codes.join_code = upper(trim(requested_code))
    and c.is_published;

  if not found then
    raise exception 'No published course matches that join code'
      using errcode = '22023';
  end if;

  insert into public.enrollments (course_id, student_id)
  values (target_course.id, auth.uid())
  on conflict on constraint enrollments_course_student_unique do nothing;

  return query
  select target_course.id, target_course.title, target_course.description;
end;
$$;

revoke all on function public.create_course(text, text) from public, anon, authenticated;
revoke all on function public.get_instructor_courses() from public, anon, authenticated;
revoke all on function public.join_course(text) from public, anon, authenticated;
grant execute on function public.create_course(text, text) to authenticated;
grant execute on function public.get_instructor_courses() to authenticated;
grant execute on function public.join_course(text) to authenticated;

insert into storage.buckets (
  id,
  name,
  public,
  allowed_mime_types
)
values (
  'course-documents',
  'course-documents',
  false,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'image/jpeg',
    'image/png'
  ]
)
on conflict (id) do update
set
  public = false,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Course members can read course documents" on storage.objects;
create policy "Course members can read course documents"
on storage.objects for select
to authenticated
using (
  bucket_id = 'course-documents'
  and exists (
    select 1
    from public.presentations p
    where p.storage_path = name
      and p.kind = 'instructor_resource'::public.presentation_kind
      and (
        public.is_course_instructor(p.course_id)
        or public.is_enrolled_in_course(p.course_id)
      )
  )
);

drop policy if exists "Instructors can upload course documents" on storage.objects;
create policy "Instructors can upload course documents"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'course-documents'
  and (storage.foldername(name))[2] = (select auth.uid())::text
  and exists (
    select 1
    from public.courses c
    where c.id::text = (storage.foldername(name))[1]
      and public.is_course_instructor(c.id)
  )
);

drop policy if exists "Instructors can delete own course documents" on storage.objects;
create policy "Instructors can delete own course documents"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'course-documents'
  and (storage.foldername(name))[2] = (select auth.uid())::text
  and exists (
    select 1
    from public.courses c
    where c.id::text = (storage.foldername(name))[1]
      and public.is_course_instructor(c.id)
  )
);

do $$
begin
  if not exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) then
    raise exception 'Supabase Realtime publication is unavailable';
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'courses'
  ) then
    alter publication supabase_realtime add table public.courses;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'enrollments'
  ) then
    alter publication supabase_realtime add table public.enrollments;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'presentations'
  ) then
    alter publication supabase_realtime add table public.presentations;
  end if;
end;
$$;

commit;
