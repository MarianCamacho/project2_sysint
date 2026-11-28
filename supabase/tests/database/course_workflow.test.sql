-- Stage 3 course-code workflow tests. Run after applying all LMS migrations
-- to a disposable development project or local Supabase database.
begin;

create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public, auth, pg_temp;

select plan(5);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('81000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'stage3-instructor@example.invalid', 'test-only', now(), '{}'::jsonb, '{"full_name":"Stage Three Instructor"}'::jsonb, now(), now()),
  ('81000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'stage3-student@example.invalid', 'test-only', now(), '{}'::jsonb, '{"full_name":"Stage Three Student"}'::jsonb, now(), now());

update public.profiles
set role = 'instructor'::public.account_role
where id = '81000000-0000-4000-8000-000000000001';

insert into public.courses (id, instructor_id, title, is_published)
values (
  '82000000-0000-4000-8000-000000000001',
  '81000000-0000-4000-8000-000000000001',
  'Stage Three Join Course',
  true
);

insert into public.course_join_codes (course_id, join_code)
values ('82000000-0000-4000-8000-000000000001', 'A1B2C3D4E5');

select set_config('request.jwt.claim.sub', '81000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claims', '{"sub":"81000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

select ok(
  (select course_join_code is not null from public.create_course('Created through RPC', null)),
  'instructor can create a course and receives its generated join code'
);

reset role;

select set_config('request.jwt.claim.sub', '81000000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claims', '{"sub":"81000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;

select is(
  (select count(*)::int from public.join_course('a1b2c3d4e5')),
  1,
  'student can redeem a case-insensitive course code'
);

select is(
  (select count(*)::int from public.enrollments
   where course_id = '82000000-0000-4000-8000-000000000001'
     and student_id = auth.uid()),
  1,
  'code redemption creates the student enrollment'
);

select throws_ok(
  $$select join_code from public.course_join_codes limit 1$$,
  '42501',
  null,
  'students cannot read stored join codes directly'
);

select throws_ok(
  $$select * from public.get_instructor_courses()$$,
  '42501',
  null,
  'students cannot use the instructor course listing RPC'
);

reset role;
select * from finish();
rollback;
