-- Stage 2 RLS tests. Run only after applying the paired migration to a disposable
-- development project or a local Supabase database. All fixture changes roll back.
begin;

create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public, auth, pg_temp;

select plan(18);

-- Deterministic fixture identities exist only inside this rolled-back test.
insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'stage2-student1@example.invalid', 'test-only', now(), '{}'::jsonb, '{"full_name":"Stage Two Student One","student_id":"TEST-001"}'::jsonb, now(), now()),
  ('10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'stage2-student2@example.invalid', 'test-only', now(), '{}'::jsonb, '{"full_name":"Stage Two Student Two","student_id":"TEST-002"}'::jsonb, now(), now()),
  ('20000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'stage2-instructor@example.invalid', 'test-only', now(), '{}'::jsonb, '{"full_name":"Stage Two Instructor"}'::jsonb, now(), now());

-- New Auth users must always start as students, regardless of editable metadata.
update public.profiles
set role = 'instructor'::public.account_role
where id = '20000000-0000-4000-8000-000000000001';

insert into public.courses (id, instructor_id, title, is_published) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Stage Two Course', true),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', 'Stage Two Other Course', true);

insert into public.enrollments (course_id, student_id) values
  ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001'),
  ('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002');

insert into public.learning_materials (id, uploaded_by, title)
values ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Shared material');

insert into public.presentations (id, course_id, uploaded_by, kind, title) values
  ('50000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'student_work', 'Student One private presentation'),
  ('50000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'student_work', 'Student Two private presentation'),
  ('50000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'instructor_resource', 'Instructor presentation');

insert into public.exercises (id, course_id, title, is_published)
values ('60000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'Published exercise', true);

insert into public.submissions (id, exercise_id, student_id, answer_text)
values ('70000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Test answer');

insert into public.submission_reviews (submission_id, reviewed_by, grade, feedback)
values ('70000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 88, 'Test feedback');

-- Student One: own course, own submission, assigned instructor, shared resources.
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

select is((select role::text from public.profiles where id = auth.uid()), 'student', 'signup trigger creates Student profile');
select is((select count(*)::int from public.learning_materials), 1, 'signed-in student can read general learning materials');
select is((select count(*)::int from public.presentations), 2, 'student sees own work and enrolled-course instructor presentation only');
select is((select count(*)::int from public.exercises), 1, 'student sees published exercise in enrolled course');
select is((select count(*)::int from public.submissions), 1, 'student sees own submission only');
select is((select count(*)::int from public.submission_reviews), 1, 'student can read own review');
select throws_ok(
  $$update public.profiles set role = 'instructor' where id = auth.uid()$$,
  '42501',
  null,
  'student cannot promote their own profile'
);

reset role;

-- Student Two is enrolled in a different course, so another student's work and
-- the first course's exercise/submission/review must remain invisible.
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;

select is((select count(*)::int from public.presentations), 1, 'student sees their own presentation but not another course presentation');
select is((select count(*)::int from public.exercises), 0, 'student cannot see exercise outside their enrolled course');
select is((select count(*)::int from public.submissions), 0, 'student cannot read another student submission');
select is((select count(*)::int from public.submission_reviews), 0, 'student cannot read another student review');
select throws_ok(
  $$insert into public.enrollments (course_id, student_id) values ('30000000-0000-4000-8000-000000000001', auth.uid())$$,
  '42501',
  null,
  'student cannot insert enrollments directly outside course-code redemption'
);
select throws_ok(
  $$insert into public.presentations (course_id, kind, title) values ('30000000-0000-4000-8000-000000000001', 'student_work', 'Unauthorized attempt')$$,
  '42501',
  null,
  'student cannot upload a course presentation without enrollment'
);
with attempted as (
  update public.submission_reviews
  set grade = 100
  where submission_id = '70000000-0000-4000-8000-000000000001'
  returning submission_id
)
select is(
  (select count(*)::int from attempted),
  0,
  'student cannot change an instructor review'
);

reset role;

-- Responsible instructor can review work in their own courses.
select set_config('request.jwt.claim.sub', '20000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

select is((select count(*)::int from public.learning_materials), 1, 'instructor can read general learning materials');
select is((select count(*)::int from public.presentations), 3, 'course instructor can read student work and instructor resources in owned courses');
select is((select count(*)::int from public.submissions), 1, 'course instructor can read submissions for owned courses');
select is((select count(*)::int from public.submission_reviews), 1, 'course instructor can read reviews for owned courses');

reset role;
select * from finish();
rollback;
