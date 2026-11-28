begin;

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

revoke all on function public.join_course(text) from public, anon, authenticated;
grant execute on function public.join_course(text) to authenticated;

commit;
