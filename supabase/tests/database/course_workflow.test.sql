-- Course, task, submission, and notification tests. Run after applying all LMS migrations
-- to a disposable development project or local Supabase database.
begin;

create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public, auth, pg_temp;

select plan(16);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('81000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'stage3-instructor@example.invalid', 'test-only', now(), '{}'::jsonb, '{"full_name":"Stage Three Instructor"}'::jsonb, now(), now()),
  ('81000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'stage3-student@example.invalid', 'test-only', now(), '{}'::jsonb, '{"full_name":"Stage Three Student"}'::jsonb, now(), now()),
  ('81000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'stage3-outsider@example.invalid', 'test-only', now(), '{}'::jsonb, '{"full_name":"Stage Three Outsider"}'::jsonb, now(), now());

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

select lives_ok(
  $$insert into public.exercises (
    id, course_id, title, due_at, is_published
  ) values (
    '82000000-0000-4000-8000-000000000011',
    '82000000-0000-4000-8000-000000000001',
    'Upcoming task',
    now() + interval '12 hours',
    true
  )$$,
  'instructor can publish a course task with a deadline'
);

select lives_ok(
  $$insert into public.exercises (
    id, course_id, title, due_at, is_published
  ) values (
    '82000000-0000-4000-8000-000000000012',
    '82000000-0000-4000-8000-000000000001',
    'Past-due task',
    now() - interval '1 hour',
    true
  )$$,
  'instructor can publish a past-due task for late-submission handling'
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
  (select count(*)::int from public.join_course('A1B2C3D4E5')),
  1,
  'redeeming an already-used code is idempotent'
);

select is(
  (select count(*)::int from public.enrollments
   where course_id = '82000000-0000-4000-8000-000000000001'
     and student_id = auth.uid()),
  1,
  'code redemption creates the student enrollment'
);

select refresh_task_notifications();

select is(
  (select count(*)::int from public.lms_notifications
   where exercise_id = '82000000-0000-4000-8000-000000000011'
     and notification_type = 'due_reminder'),
  1,
  'student receives an in-app reminder for a task due within 24 hours'
);

select is(
  (select count(*)::int from public.submit_course_task(
    '82000000-0000-4000-8000-000000000011',
    'Submitted before the deadline',
    null
  )),
  1,
  'student can submit a written task response'
);

select refresh_task_notifications();

select is(
  (select count(*)::int from public.lms_notifications
   where exercise_id = '82000000-0000-4000-8000-000000000011'
     and notification_type = 'due_reminder'),
  0,
  'on-time submission clears the due reminder'
);

select is(
  (select count(*)::int from public.submit_course_task(
    '82000000-0000-4000-8000-000000000012',
    'Submitted after the deadline',
    null
  )),
  1,
  'student can submit a task after its deadline'
);

select refresh_task_notifications();

select is(
  (select count(*)::int from public.lms_notifications
   where exercise_id = '82000000-0000-4000-8000-000000000012'
     and notification_type = 'overdue_warning'
     and title = 'Late task submission'),
  1,
  'late submission creates a warning notification'
);

select is(
  (select count(*)::int from public.get_course_members('82000000-0000-4000-8000-000000000001')),
  2,
  'enrolled students can see the professor and course roster'
);

select throws_ok(
  $$insert into public.exercises (course_id, title, due_at, is_published)
    values ('82000000-0000-4000-8000-000000000001', 'Student-created task', now(), true)$$,
  '42501',
  null,
  'students cannot create course tasks'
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

select set_config('request.jwt.claim.sub', '81000000-0000-4000-8000-000000000003', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claims', '{"sub":"81000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$select * from public.get_course_members('82000000-0000-4000-8000-000000000001')$$,
  '42501',
  null,
  'users who are not course members cannot read the roster'
);

reset role;
select * from finish();
rollback;
