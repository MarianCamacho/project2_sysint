begin;

create or replace function public.get_course_members_with_ids(requested_course_id uuid)
returns table (
  member_id uuid,
  member_name text,
  member_role public.account_role,
  is_current_user boolean
)
language plpgsql
stable
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if auth.uid() is null
    or (
      not public.is_course_instructor(requested_course_id)
      and not public.is_enrolled_in_course(requested_course_id)
    ) then
    raise exception 'Only course members can view the course roster'
      using errcode = '42501';
  end if;

  return query
  select
    case
      when public.is_course_instructor(requested_course_id) then p.id
      else null::uuid
    end,
    coalesce(nullif(trim(p.full_name), ''), 'Professor'),
    p.role,
    p.id = auth.uid()
  from public.courses c
  join public.profiles p on p.id = c.instructor_id
  where c.id = requested_course_id

  union all

  select
    case
      when public.is_course_instructor(requested_course_id) then p.id
      else null::uuid
    end,
    coalesce(nullif(trim(p.full_name), ''), 'Student'),
    p.role,
    p.id = auth.uid()
  from public.enrollments e
  join public.profiles p on p.id = e.student_id
  where e.course_id = requested_course_id
    and p.role = 'student'::public.account_role
  order by 3 desc, 2;
end;
$$;

revoke all on function public.get_course_members_with_ids(uuid)
  from public, anon, authenticated;
grant execute on function public.get_course_members_with_ids(uuid)
  to authenticated;

drop policy if exists enrollments_delete_by_course_instructor
  on public.enrollments;
create policy enrollments_delete_by_course_instructor
on public.enrollments for delete
to authenticated
using (public.is_course_instructor(course_id));

drop policy if exists students_can_leave_own_enrollment
  on public.enrollments;
create policy students_can_leave_own_enrollment
on public.enrollments for delete
to authenticated
using (
  student_id = (select auth.uid())
  and public.has_lms_role('student'::public.account_role)
);

commit;
