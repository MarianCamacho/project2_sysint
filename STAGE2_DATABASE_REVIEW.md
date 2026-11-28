# Supabase database migration notes

These are implementation/review files for the LMS database. **The migrations and policy tests have not been verified against the connected Supabase project.** Apply them to a disposable development project first.

## Files

- `supabase/migrations/20261128185100_stage2_lms_schema.sql` — creates the core LMS tables, a signup trigger that creates a Student profile, a backfill for existing Stage 1 accounts, least-privilege client grants, and Row Level Security policies.
- `supabase/migrations/20261129001000_profile_contact_program.sql` — adds the profile fields used by profile setup and editing.
- `supabase/migrations/20261129002000_courses_documents_realtime.sql` — adds secure course creation and code-based enrollment, private course document storage, and Realtime publication membership.
- `supabase/migrations/20261129003000_course_members_and_cleanup.sql` — adds course-member roster access and private Storage cleanup after course deletion.
- `supabase/migrations/20261129004000_tasks_submissions_notifications.sql` — adds task reminders and overdue warnings, private student submission files, a submission RPC, and task/submission Realtime publication membership.
- `supabase/migrations/20261129005000_fix_join_course_ambiguous_column.sql` — updates the course-join RPC to use the enrollment unique constraint explicitly, avoiding an ambiguous `course_id` reference.
- `supabase/tests/database/rls_policies.test.sql` — pgTAP tests using temporary fixture users. The test transaction rolls back its fixture records.
- `supabase/tests/database/course_workflow.test.sql` — pgTAP tests for instructor course creation, private course-code redemption, and enrolled-member roster access.

## What the migration covers

The migration creates `profiles`, `courses`, `enrollments`, `learning_materials`, `presentations`, `exercises`, `submissions`, and `submission_reviews`. It does not change frontend files, create Storage buckets, or upload files. The `storage_path` fields are placeholders for a later Storage stage.

New and backfilled profiles default to Student. The signup trigger ignores any role in editable Auth metadata. A regular client can edit a profile's name and student ID, but cannot change its role. A user can read their own role and name; student ID is not exposed through the client `SELECT` grant. The project owner can later assign an instructor role in the Supabase SQL Editor using the trusted database owner role.

RLS intends to enforce these access rules:

- Authenticated users can read general learning-material records; an uploader can manage their own record.
- A student can read their own course presentation; the course instructor can read student work; enrolled students and that course's instructor can read instructor resources.
- Students can see published exercises and submit to exercises in courses where they are enrolled. They can read their own submissions and reviews. The responsible instructor can read and review work for their course.
- Students cannot directly create their own enrollment row. The `join_course` RPC validates the code and student role before writing an enrollment.

The grading value has no assumed scale/range because none was specified. File type/size limits and Storage object policies are not set in this stage.

Course workspaces also separate instructor-managed materials from tasks. Instructors can replace or delete course materials and create tasks with deadlines; enrolled students can submit written responses and/or private files, including after the deadline. The app marks overdue or late work and creates persistent in-app reminders within 24 hours of a deadline and overdue/late warnings. These are not operating-system push notifications; they refresh on app load and while an authenticated app tab is open.

## Test coverage

The Stage 2 pgTAP test covers the student-default signup trigger, general-material visibility, presentation privacy, course exercise visibility, submission and review access, denial of self-promotion, denial of direct enrollment writes outside the join-code RPC, denial of a presentation upload to a course without enrollment, and instructor access to their course work. The course workflow test covers course creation, code redemption, enrollment creation, roster access, task creation and submission, reminder and late-warning behavior, student task-creation denial, and protection of the private join-code table. Storage policy behavior still needs to be manually verified in development.

It creates test identities directly in `auth.users` inside a transaction; it does not send email or create real accounts. It uses the `pgtap` extension and is structured for `supabase test db` or a PostgreSQL session that permits pgTAP and role switching. Do not run it against production data. Because the project currently has no Supabase CLI config or local test database initialized, this file has not been executed here.

## Before applying

Apply Stage 2, the profile-fields migration, and then the course/documents, course-members, task/submission/notification, and course-join fix migrations to the same development project before using the updated app. These migrations create database objects, private Storage buckets, and Realtime publication entries. Review the SQL first, run both pgTAP test files, and verify course file uploads/replacement/deletion, task creation/editing, student submissions and late status, reminders, roster access, and live updates in development before applying to any other environment. Never put a service-role key or database password in frontend files.
