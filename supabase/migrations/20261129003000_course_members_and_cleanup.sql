begin;

create or replace function public.get_course_members(requested_course_id uuid)
returns table (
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
    coalesce(nullif(trim(p.full_name), ''), 'Professor') as member_name,
    p.role as member_role,
    p.id = auth.uid() as is_current_user
  from public.courses c
  join public.profiles p on p.id = c.instructor_id
  where c.id = requested_course_id

  union all

  select
    coalesce(nullif(trim(p.full_name), ''), 'Student') as member_name,
    p.role as member_role,
    p.id = auth.uid() as is_current_user
  from public.enrollments e
  join public.profiles p on p.id = e.student_id
  where e.course_id = requested_course_id
    and p.role = 'student'::public.account_role
  order by 2 desc, 1;
end;
$$;

revoke all on function public.get_course_members(uuid) from public, anon, authenticated;
grant execute on function public.get_course_members(uuid) to authenticated;

drop policy if exists "Instructors can delete own course documents" on storage.objects;
create policy "Instructors can delete own course documents"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'course-documents'
  and (storage.foldername(name))[2] = (select auth.uid())::text
  and (
    not exists (
      select 1
      from public.courses c
      where c.id::text = (storage.foldername(name))[1]
    )
    or exists (
      select 1
      from public.courses c
      where c.id::text = (storage.foldername(name))[1]
        and public.is_course_instructor(c.id)
    )
  )
);

commit;
