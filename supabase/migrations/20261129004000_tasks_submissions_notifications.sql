begin;

create table if not exists public.lms_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  notification_type text not null check (
    notification_type in ('due_reminder', 'overdue_warning')
  ),
  due_at timestamptz not null,
  title text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  constraint lms_notifications_user_exercise_type_unique
    unique (user_id, exercise_id, notification_type)
);

create index if not exists lms_notifications_user_created_at_idx
  on public.lms_notifications (user_id, created_at desc);

alter table public.lms_notifications enable row level security;
revoke all on public.lms_notifications from public, anon, authenticated;

create policy lms_notifications_read_own
on public.lms_notifications for select
to authenticated
using (user_id = (select auth.uid()));

create policy lms_notifications_mark_own_read
on public.lms_notifications for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

grant select on public.lms_notifications to authenticated;
grant update (is_read) on public.lms_notifications to authenticated;

create or replace function public.submit_course_task(
  requested_exercise_id uuid,
  requested_answer_text text default null,
  requested_storage_path text default null
)
returns table (
  submission_id uuid,
  submitted_at timestamptz,
  answer_text text,
  storage_path text
)
language plpgsql
security definer
set search_path = public, auth, storage, pg_temp
as $$
declare
  target_course_id uuid;
  task_is_published boolean;
  saved_submission public.submissions%rowtype;
  normalized_answer text := nullif(trim(requested_answer_text), '');
begin
  if auth.uid() is null
    or not public.has_lms_role('student'::public.account_role) then
    raise exception 'Only students can submit course tasks'
      using errcode = '42501';
  end if;

  select x.course_id, x.is_published
  into target_course_id, task_is_published
  from public.exercises x
  where x.id = requested_exercise_id
  for update;

  if not found
    or not task_is_published
    or not public.is_enrolled_in_course(target_course_id) then
    raise exception 'This task is not available to your account'
      using errcode = '42501';
  end if;

  if normalized_answer is null and requested_storage_path is null then
    raise exception 'Add a written response or attach a file'
      using errcode = '22023';
  end if;

  if length(normalized_answer) > 20000 then
    raise exception 'Written responses must be 20000 characters or fewer'
      using errcode = '22023';
  end if;

  if requested_storage_path is not null and not exists (
    select 1
    from storage.objects o
    where o.bucket_id = 'course-submissions'
      and o.name = requested_storage_path
      and (storage.foldername(o.name))[1] = target_course_id::text
      and (storage.foldername(o.name))[2] = requested_exercise_id::text
      and (storage.foldername(o.name))[3] = (select auth.uid())::text
  ) then
    raise exception 'The attached submission file is not available'
      using errcode = '22023';
  end if;

  select s.*
  into saved_submission
  from public.submissions s
  where s.exercise_id = requested_exercise_id
    and s.student_id = auth.uid()
  order by s.submitted_at desc
  limit 1
  for update;

  if found then
    update public.submissions s
    set
      answer_text = normalized_answer,
      storage_path = requested_storage_path,
      submitted_at = now(),
      updated_at = now()
    where s.id = saved_submission.id
    returning s.* into saved_submission;
  else
    insert into public.submissions (
      exercise_id,
      student_id,
      answer_text,
      storage_path
    )
    values (
      requested_exercise_id,
      auth.uid(),
      normalized_answer,
      requested_storage_path
    )
    returning * into saved_submission;
  end if;

  return query
  select
    saved_submission.id,
    saved_submission.submitted_at,
    saved_submission.answer_text,
    saved_submission.storage_path;
end;
$$;

revoke all on function public.submit_course_task(uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.submit_course_task(uuid, text, text)
  to authenticated;

create or replace function public.refresh_task_notifications()
returns void
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if auth.uid() is null
    or not public.has_lms_role('student'::public.account_role) then
    return;
  end if;

  delete from public.lms_notifications n
  where n.user_id = auth.uid()
    and n.notification_type = 'due_reminder'
    and not exists (
      select 1
      from public.exercises x
      join public.enrollments e on e.course_id = x.course_id
      left join lateral (
        select s.submitted_at
        from public.submissions s
        where s.exercise_id = x.id
          and s.student_id = auth.uid()
        order by s.submitted_at desc
        limit 1
      ) latest_submission on true
      where x.id = n.exercise_id
        and e.student_id = auth.uid()
        and x.is_published
        and x.due_at > now()
        and x.due_at <= now() + interval '24 hours'
        and latest_submission.submitted_at is null
    );

  delete from public.lms_notifications n
  where n.user_id = auth.uid()
    and n.notification_type = 'overdue_warning'
    and not exists (
      select 1
      from public.exercises x
      join public.enrollments e on e.course_id = x.course_id
      left join lateral (
        select s.submitted_at
        from public.submissions s
        where s.exercise_id = x.id
          and s.student_id = auth.uid()
        order by s.submitted_at desc
        limit 1
      ) latest_submission on true
      where x.id = n.exercise_id
        and e.student_id = auth.uid()
        and x.is_published
        and x.due_at <= now()
        and (
          latest_submission.submitted_at is null
          or latest_submission.submitted_at > x.due_at
        )
    );

  insert into public.lms_notifications as existing_notification (
    user_id,
    exercise_id,
    notification_type,
    due_at,
    title,
    message
  )
  select
    auth.uid(),
    x.id,
    'due_reminder',
    x.due_at,
    'Task due soon',
    format('"%s" is due within 24 hours.', x.title)
  from public.exercises x
  join public.enrollments e on e.course_id = x.course_id
  left join lateral (
    select s.submitted_at
    from public.submissions s
    where s.exercise_id = x.id
      and s.student_id = auth.uid()
    order by s.submitted_at desc
    limit 1
  ) latest_submission on true
  where e.student_id = auth.uid()
    and x.is_published
    and x.due_at > now()
    and x.due_at <= now() + interval '24 hours'
    and latest_submission.submitted_at is null
  on conflict (user_id, exercise_id, notification_type) do update
  set
    due_at = excluded.due_at,
    title = excluded.title,
    message = excluded.message,
    is_read = false,
    created_at = now()
  where existing_notification.due_at is distinct from excluded.due_at;

  insert into public.lms_notifications as existing_notification (
    user_id,
    exercise_id,
    notification_type,
    due_at,
    title,
    message
  )
  select
    auth.uid(),
    x.id,
    'overdue_warning',
    x.due_at,
    case
      when latest_submission.submitted_at is null then 'Task overdue'
      else 'Late task submission'
    end,
    case
      when latest_submission.submitted_at is null
        then format('No submission was received for "%s". This task is overdue.', x.title)
      else format('Your submission for "%s" was turned in after the deadline.', x.title)
    end
  from public.exercises x
  join public.enrollments e on e.course_id = x.course_id
  left join lateral (
    select s.submitted_at
    from public.submissions s
    where s.exercise_id = x.id
      and s.student_id = auth.uid()
    order by s.submitted_at desc
    limit 1
  ) latest_submission on true
  where e.student_id = auth.uid()
    and x.is_published
    and x.due_at <= now()
    and (
      latest_submission.submitted_at is null
      or latest_submission.submitted_at > x.due_at
    )
  on conflict (user_id, exercise_id, notification_type) do update
  set
    due_at = excluded.due_at,
    title = excluded.title,
    message = excluded.message,
    is_read = false,
    created_at = now()
  where existing_notification.due_at is distinct from excluded.due_at
    or existing_notification.message is distinct from excluded.message;
end;
$$;

revoke all on function public.refresh_task_notifications()
  from public, anon, authenticated;
grant execute on function public.refresh_task_notifications()
  to authenticated;

insert into storage.buckets (
  id,
  name,
  public,
  allowed_mime_types
)
values (
  'course-submissions',
  'course-submissions',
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

drop policy if exists "Students can upload own task submissions" on storage.objects;
create policy "Students can upload own task submissions"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'course-submissions'
  and (storage.foldername(name))[3] = (select auth.uid())::text
  and public.has_lms_role('student'::public.account_role)
  and exists (
    select 1
    from public.exercises x
    where x.id::text = (storage.foldername(name))[2]
      and x.course_id::text = (storage.foldername(name))[1]
      and x.is_published
      and public.is_enrolled_in_course(x.course_id)
  )
);

drop policy if exists "Students and instructors can read submissions" on storage.objects;
create policy "Students and instructors can read submissions"
on storage.objects for select
to authenticated
using (
  bucket_id = 'course-submissions'
  and exists (
    select 1
    from public.submissions s
    join public.exercises x on x.id = s.exercise_id
    where s.storage_path = name
      and (
        s.student_id = (select auth.uid())
        or public.is_course_instructor(x.course_id)
      )
  )
);

drop policy if exists "Students can delete own task submission files" on storage.objects;
create policy "Students can delete own task submission files"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'course-submissions'
  and (storage.foldername(name))[3] = (select auth.uid())::text
  and (
    not exists (
      select 1
      from public.exercises x
      where x.id::text = (storage.foldername(name))[2]
        and x.course_id::text = (storage.foldername(name))[1]
    )
    or exists (
      select 1
      from public.exercises x
      where x.id::text = (storage.foldername(name))[2]
        and x.course_id::text = (storage.foldername(name))[1]
        and public.is_enrolled_in_course(x.course_id)
    )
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
      and tablename = 'exercises'
  ) then
    alter publication supabase_realtime add table public.exercises;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'submissions'
  ) then
    alter publication supabase_realtime add table public.submissions;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'lms_notifications'
  ) then
    alter publication supabase_realtime add table public.lms_notifications;
  end if;
end;
$$;

commit;
