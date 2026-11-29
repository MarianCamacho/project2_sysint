begin;

drop policy if exists submissions_delete_own on public.submissions;
create policy submissions_delete_own
on public.submissions for delete
to authenticated
using (
  student_id = (select auth.uid())
  and public.has_lms_role('student'::public.account_role)
);

commit;
