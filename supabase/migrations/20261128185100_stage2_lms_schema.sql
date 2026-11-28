-- Stage 2 (review only): core LMS tables and Row Level Security.
-- This file has NOT been applied to any Supabase project.
-- Storage buckets and Storage object policies are intentionally deferred.

begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- These enums are deliberately small and server-controlled.
do $$ begin
  create type public.account_role as enum ('student', 'instructor');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.presentation_kind as enum ('student_work', 'instructor_resource');
exception when duplicate_object then null;
end $$;

-- Safely reconcile a possible Stage 1 schema before creating any missing Stage 2 objects.
-- Drop existing application policies first; the policy declarations below are recreated.
do $$
declare
  policy_row record;
begin
  for policy_row in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'profiles', 'courses', 'enrollments', 'learning_materials',
        'presentations', 'exercises', 'submissions', 'submission_reviews'
      )
  loop
    execute format(
      'drop policy if exists %I on %I.%I',
      policy_row.policyname,
      policy_row.schemaname,
      policy_row.tablename
    );
  end loop;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.account_role not null default 'student',
  full_name text,
  student_id text,
  contact_number text,
  college_program text,
  year_level text default '1st Year',
  created_at timestamptz not null default now(),
  constraint profiles_full_name_length check (full_name is null or length(full_name) <= 160),
  constraint profiles_student_id_length check (student_id is null or length(student_id) <= 80)
);

-- Convert the original text-based role column, if present, to the account_role enum.
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'role'
  ) then
    alter table public.profiles add column if not exists role_new public.account_role;

    execute $role_update$
      update public.profiles
      set role_new = case
        when lower(trim(role::text)) in ('professor', 'instructor') then 'instructor'::public.account_role
        else 'student'::public.account_role
      end
    $role_update$;

    alter table public.profiles alter column role_new set default 'student';
    alter table public.profiles alter column role_new set not null;
    alter table public.profiles drop column role;
    alter table public.profiles rename column role_new to role;
  else
    alter table public.profiles add column role public.account_role not null default 'student';
  end if;
end;
$$;

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  title text not null check (length(trim(title)) > 0 and length(title) <= 200),
  description text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.courses
  add column if not exists instructor_id uuid references public.profiles(id) on delete restrict,
  add column if not exists is_published boolean not null default false,
  add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'courses'
      and column_name = 'professor_id'
  ) then
    execute 'update public.courses set instructor_id = professor_id where instructor_id is null';
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1
    where to_regclass('public.courses') is not null
      and not exists (
        select 1
        from public.courses
        where instructor_id is null
      )
  ) then
    return;
  end if;

  alter table public.courses alter column instructor_id set not null;
end;
$$;

create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  enrolled_at timestamptz not null default now(),
  constraint enrollments_course_student_unique unique (course_id, student_id)
);

alter table public.enrollments
  add column if not exists student_id uuid references public.profiles(id) on delete cascade;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'enrollments'
      and column_name = 'user_id'
  ) then
    execute 'update public.enrollments set student_id = user_id where student_id is null';
  end if;
end;
$$;

do $$
begin
  if not exists (select 1 from public.enrollments where student_id is null) then
    alter table public.enrollments alter column student_id set not null;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.enrollments'::regclass
      and contype = 'u'
      and conname = 'enrollments_course_student_unique'
  ) then
    alter table public.enrollments
      add constraint enrollments_course_student_unique
      unique (course_id, student_id);
  end if;
end;
$$;

-- General learning materials are visible to every authenticated user.
-- storage_path is metadata for a later Storage stage; this migration creates no bucket.
create table if not exists public.learning_materials (
  id uuid primary key default gen_random_uuid(),
  uploaded_by uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  title text not null check (length(trim(title)) > 0 and length(title) <= 200),
  description text,
  storage_path text,
  created_at timestamptz not null default now()
);

alter table public.learning_materials
  add column if not exists uploaded_by uuid references public.profiles(id) on delete restrict,
  add column if not exists storage_path text;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'learning_materials'
      and column_name = 'uploader_id'
  ) then
    execute 'update public.learning_materials set uploaded_by = uploader_id where uploaded_by is null';
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'learning_materials'
      and column_name = 'file_path'
  ) then
    execute 'update public.learning_materials set storage_path = file_path where storage_path is null';
  end if;

  if not exists (select 1 from public.learning_materials where uploaded_by is null) then
    alter table public.learning_materials alter column uploaded_by set not null;
  end if;
end;
$$;

create table if not exists public.presentations (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  uploaded_by uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  kind public.presentation_kind not null,
  title text not null check (length(trim(title)) > 0 and length(title) <= 200),
  description text,
  storage_path text,
  created_at timestamptz not null default now()
);

create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null check (length(trim(title)) > 0 and length(title) <= 200),
  description text,
  due_at timestamptz,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  student_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  answer_text text,
  storage_path text,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint submissions_answer_or_file check (
    nullif(trim(coalesce(answer_text, '')), '') is not null or storage_path is not null
  )
);

-- Reviews are separate from submissions so students never receive write permission
-- on grade or feedback columns.
create table if not exists public.submission_reviews (
  submission_id uuid primary key references public.submissions(id) on delete cascade,
  reviewed_by uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  grade numeric,
  feedback text,
  reviewed_at timestamptz not null default now()
);

-- On signup, copy only profile fields from Auth metadata and always assign Student.
-- Auth user metadata is user-editable, so it is never trusted for the role.
create or replace function private.create_student_profile_for_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, role, full_name, student_id)
  values (
    new.id,
    'student'::public.account_role,
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'student_id'), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function private.create_student_profile_for_auth_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_make_profile on auth.users;
create trigger on_auth_user_created_make_profile
after insert on auth.users
for each row execute function private.create_student_profile_for_auth_user();

-- Backfill accounts created during Stage 1. Existing profile rows (including any
-- deliberately assigned instructor role) are left untouched.
insert into public.profiles (id, role, full_name, student_id)
select
  u.id,
  'student'::public.account_role,
  nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
  nullif(trim(u.raw_user_meta_data ->> 'student_id'), '')
from auth.users as u
on conflict (id) do nothing;

-- These SECURITY DEFINER helpers avoid RLS recursion when a policy needs to
-- inspect a profile, course, enrollment, or exercise relationship.
create or replace function public.has_lms_role(required_role public.account_role)
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = required_role
  );
$$;

create or replace function public.is_course_instructor(target_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1
    from public.courses c
    join public.profiles p on p.id = c.instructor_id
    where c.id = target_course_id
      and c.instructor_id = (select auth.uid())
      and p.role = 'instructor'::public.account_role
  );
$$;

create or replace function public.is_enrolled_in_course(target_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1
    from public.enrollments e
    join public.profiles p on p.id = e.student_id
    where e.course_id = target_course_id
      and e.student_id = (select auth.uid())
      and p.role = 'student'::public.account_role
  );
$$;

create or replace function public.is_enrolled_in_exercise(target_exercise_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1
    from public.exercises x
    join public.enrollments e on e.course_id = x.course_id
    join public.profiles p on p.id = e.student_id
    where x.id = target_exercise_id
      and e.student_id = (select auth.uid())
      and p.role = 'student'::public.account_role
  );
$$;

create or replace function public.can_view_lms_profile(target_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select target_profile_id = (select auth.uid())
    or exists (
      select 1
      from public.enrollments e
      join public.courses c on c.id = e.course_id
      where e.student_id = target_profile_id
        and c.instructor_id = (select auth.uid())
    )
    or exists (
      select 1
      from public.enrollments e
      join public.courses c on c.id = e.course_id
      where e.student_id = (select auth.uid())
        and c.instructor_id = target_profile_id
    );
$$;

revoke all on function public.has_lms_role(public.account_role) from public, anon;
revoke all on function public.is_course_instructor(uuid) from public, anon;
revoke all on function public.is_enrolled_in_course(uuid) from public, anon;
revoke all on function public.is_enrolled_in_exercise(uuid) from public, anon;
revoke all on function public.can_view_lms_profile(uuid) from public, anon;
grant execute on function public.has_lms_role(public.account_role) to authenticated;
grant execute on function public.is_course_instructor(uuid) to authenticated;
grant execute on function public.is_enrolled_in_course(uuid) to authenticated;
grant execute on function public.is_enrolled_in_exercise(uuid) to authenticated;
grant execute on function public.can_view_lms_profile(uuid) to authenticated;

-- Enable RLS on every application table created here.
alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.enrollments enable row level security;
alter table public.learning_materials enable row level security;
alter table public.presentations enable row level security;
alter table public.exercises enable row level security;
alter table public.submissions enable row level security;
alter table public.submission_reviews enable row level security;

create policy profiles_read_related
on public.profiles for select to authenticated
using (public.can_view_lms_profile(id));

create policy profiles_update_own
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create policy courses_read_visible
on public.courses for select to authenticated
using (
  is_published
  or public.is_course_instructor(id)
  or public.is_enrolled_in_course(id)
);

create policy courses_insert_as_instructor
on public.courses for insert to authenticated
with check (
  instructor_id = (select auth.uid())
  and public.has_lms_role('instructor'::public.account_role)
);

create policy courses_update_as_instructor
on public.courses for update to authenticated
using (public.is_course_instructor(id))
with check (public.is_course_instructor(id));

create policy courses_delete_as_instructor
on public.courses for delete to authenticated
using (public.is_course_instructor(id));

create policy enrollments_read_related
on public.enrollments for select to authenticated
using (
  student_id = (select auth.uid())
  or public.is_course_instructor(course_id)
);

-- A later course-code redemption RPC will create student enrollments securely.
-- Students cannot insert their own enrollment rows directly.
create policy enrollments_insert_by_course_instructor
on public.enrollments for insert to authenticated
with check (public.is_course_instructor(course_id));

create policy enrollments_delete_by_course_instructor
on public.enrollments for delete to authenticated
using (public.is_course_instructor(course_id));

create policy learning_materials_read_signed_in
on public.learning_materials for select to authenticated
using ((select auth.uid()) is not null);

create policy learning_materials_insert_own
on public.learning_materials for insert to authenticated
with check (uploaded_by = (select auth.uid()));

create policy learning_materials_update_own
on public.learning_materials for update to authenticated
using (uploaded_by = (select auth.uid()))
with check (uploaded_by = (select auth.uid()));

create policy learning_materials_delete_own
on public.learning_materials for delete to authenticated
using (uploaded_by = (select auth.uid()));

create policy presentations_read_by_course_rules
on public.presentations for select to authenticated
using (
  (kind = 'student_work'::public.presentation_kind
    and (uploaded_by = (select auth.uid()) or public.is_course_instructor(course_id)))
  or
  (kind = 'instructor_resource'::public.presentation_kind
    and (public.is_course_instructor(course_id) or public.is_enrolled_in_course(course_id)))
);

create policy presentations_insert_by_authorized_uploader
on public.presentations for insert to authenticated
with check (
  uploaded_by = (select auth.uid())
  and (
    (kind = 'student_work'::public.presentation_kind
      and public.has_lms_role('student'::public.account_role)
      and public.is_enrolled_in_course(course_id))
    or
    (kind = 'instructor_resource'::public.presentation_kind
      and public.is_course_instructor(course_id))
  )
);

create policy presentations_update_own
on public.presentations for update to authenticated
using (uploaded_by = (select auth.uid()))
with check (uploaded_by = (select auth.uid()));

create policy presentations_delete_own
on public.presentations for delete to authenticated
using (uploaded_by = (select auth.uid()));

create policy exercises_read_published_or_owned
on public.exercises for select to authenticated
using (
  public.is_course_instructor(course_id)
  or (is_published and public.is_enrolled_in_course(course_id))
);

create policy exercises_insert_by_course_instructor
on public.exercises for insert to authenticated
with check (public.is_course_instructor(course_id));

create policy exercises_update_by_course_instructor
on public.exercises for update to authenticated
using (public.is_course_instructor(course_id))
with check (public.is_course_instructor(course_id));

create policy exercises_delete_by_course_instructor
on public.exercises for delete to authenticated
using (public.is_course_instructor(course_id));

create policy submissions_read_own_or_course_instructor
on public.submissions for select to authenticated
using (
  student_id = (select auth.uid())
  or exists (
    select 1 from public.exercises x
    where x.id = submissions.exercise_id
      and public.is_course_instructor(x.course_id)
  )
);

create policy submissions_insert_own_for_open_exercise
on public.submissions for insert to authenticated
with check (
  student_id = (select auth.uid())
  and public.has_lms_role('student'::public.account_role)
  and public.is_enrolled_in_exercise(exercise_id)
  and exists (
    select 1 from public.exercises x
    where x.id = submissions.exercise_id and x.is_published
  )
);

create policy submissions_update_own
on public.submissions for update to authenticated
using (student_id = (select auth.uid()))
with check (
  student_id = (select auth.uid())
  and public.is_enrolled_in_exercise(exercise_id)
);

create policy submission_reviews_read_student_or_instructor
on public.submission_reviews for select to authenticated
using (
  exists (
    select 1
    from public.submissions s
    where s.id = submission_reviews.submission_id
      and s.student_id = (select auth.uid())
  )
  or exists (
    select 1
    from public.submissions s
    join public.exercises x on x.id = s.exercise_id
    where s.id = submission_reviews.submission_id
      and public.is_course_instructor(x.course_id)
  )
);

create policy submission_reviews_insert_by_course_instructor
on public.submission_reviews for insert to authenticated
with check (
  reviewed_by = (select auth.uid())
  and exists (
    select 1
    from public.submissions s
    join public.exercises x on x.id = s.exercise_id
    where s.id = submission_reviews.submission_id
      and public.is_course_instructor(x.course_id)
  )
);

create policy submission_reviews_update_by_course_instructor
on public.submission_reviews for update to authenticated
using (
  exists (
    select 1
    from public.submissions s
    join public.exercises x on x.id = s.exercise_id
    where s.id = submission_reviews.submission_id
      and public.is_course_instructor(x.course_id)
  )
)
with check (
  reviewed_by = (select auth.uid())
  and exists (
    select 1
    from public.submissions s
    join public.exercises x on x.id = s.exercise_id
    where s.id = submission_reviews.submission_id
      and public.is_course_instructor(x.course_id)
  )
);

create policy submission_reviews_delete_by_course_instructor
on public.submission_reviews for delete to authenticated
using (
  exists (
    select 1
    from public.submissions s
    join public.exercises x on x.id = s.exercise_id
    where s.id = submission_reviews.submission_id
      and public.is_course_instructor(x.course_id)
  )
);

-- Explicit least-privilege grants. Column grants prevent changing protected owner,
-- course, role, and review-author fields through the client API.
revoke all on table public.profiles, public.courses, public.enrollments,
  public.learning_materials, public.presentations, public.exercises,
  public.submissions, public.submission_reviews from anon, authenticated;

grant select (id, role, full_name, contact_number, college_program, year_level)
  on public.profiles to authenticated;
grant update (full_name, student_id, contact_number, college_program, year_level)
  on public.profiles to authenticated;

grant select on public.courses to authenticated;
grant insert (title, description, is_published) on public.courses to authenticated;
grant update (title, description, is_published) on public.courses to authenticated;
grant delete on public.courses to authenticated;

grant select, delete on public.enrollments to authenticated;
grant insert (course_id, student_id) on public.enrollments to authenticated;

grant select on public.learning_materials to authenticated;
grant insert (title, description, storage_path) on public.learning_materials to authenticated;
grant update (title, description, storage_path) on public.learning_materials to authenticated;
grant delete on public.learning_materials to authenticated;

grant select on public.presentations to authenticated;
grant insert (course_id, kind, title, description, storage_path) on public.presentations to authenticated;
grant update (title, description, storage_path) on public.presentations to authenticated;
grant delete on public.presentations to authenticated;

grant select on public.exercises to authenticated;
grant insert (course_id, title, description, due_at, is_published) on public.exercises to authenticated;
grant update (title, description, due_at, is_published) on public.exercises to authenticated;
grant delete on public.exercises to authenticated;

grant select on public.submissions to authenticated;
grant insert (exercise_id, answer_text, storage_path) on public.submissions to authenticated;
grant update (answer_text, storage_path) on public.submissions to authenticated;

grant select on public.submission_reviews to authenticated;
grant insert (submission_id, grade, feedback) on public.submission_reviews to authenticated;
grant update (grade, feedback) on public.submission_reviews to authenticated;
grant delete on public.submission_reviews to authenticated;

grant usage on type public.account_role, public.presentation_kind to authenticated;

commit;
