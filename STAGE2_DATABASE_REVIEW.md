# Stage 2 database files — review copy

These are draft implementation files for Stage 2. **They have not been applied to the Supabase project, and the policy tests have not been run against it.** No credentials are needed to review them.

## Files

- `supabase/migrations/20261128185100_stage2_lms_schema.sql` — creates the core LMS tables, a signup trigger that creates a Student profile, a backfill for existing Stage 1 accounts, least-privilege client grants, and Row Level Security policies.
- `supabase/tests/database/rls_policies.test.sql` — pgTAP tests using temporary fixture users. The test transaction rolls back its fixture records.

## What the migration covers

The migration creates `profiles`, `courses`, `enrollments`, `learning_materials`, `presentations`, `exercises`, `submissions`, and `submission_reviews`. It does not change frontend files, create Storage buckets, or upload files. The `storage_path` fields are placeholders for a later Storage stage.

New and backfilled profiles default to Student. The signup trigger ignores any role in editable Auth metadata. A regular client can edit a profile's name and student ID, but cannot change its role. A user can read their own role and name; student ID is not exposed through the client `SELECT` grant. The project owner can later assign an instructor role in the Supabase SQL Editor using the trusted database owner role.

RLS intends to enforce these access rules:

- Authenticated users can read general learning-material records; an uploader can manage their own record.
- A student can read their own course presentation; the course instructor can read student work; enrolled students and that course's instructor can read instructor resources.
- Students can see published exercises and submit to exercises in courses where they are enrolled. They can read their own submissions and reviews. The responsible instructor can read and review work for their course.
- Students cannot directly create their own enrollment row. This is intentional: the later course-code redemption flow must validate a code before writing an enrollment.

The grading value has no assumed scale/range because none was specified. File type/size limits and Storage object policies are not set in this stage.

## Test coverage

The pgTAP test covers the student-default signup trigger, general-material visibility, presentation privacy, course exercise visibility, submission and review access, denial of self-promotion, denial of direct self-enrollment, denial of a presentation upload to a course without enrollment, and instructor access to their course work.

It creates test identities directly in `auth.users` inside a transaction; it does not send email or create real accounts. It uses the `pgtap` extension and is structured for `supabase test db` or a PostgreSQL session that permits pgTAP and role switching. Do not run it against production data. Because the project currently has no Supabase CLI config or local test database initialized, this file has not been executed here.

## Before applying

Review the SQL and test assertions first. Applying the migration creates database objects and changes permissions in the selected Supabase project. The safest next path is to apply it to a development/test project first, run the policy tests, inspect results, and only then decide whether to apply the same versioned migration to any other environment. Never put a service-role key or database password in frontend files.
