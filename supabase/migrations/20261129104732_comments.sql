begin;

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  course_id uuid references public.courses(id) on delete cascade,
  target_type text not null check (target_type in ('task', 'material')),
  target_id uuid not null,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (length(trim(body)) > 0 and length(body) <= 2000),
  created_at timestamptz not null default now()
);

create index if not exists comments_target_type_target_id_created_at_idx
  on public.comments (target_type, target_id, created_at);

alter table public.comments enable row level security;
revoke all on public.comments from public, anon, authenticated;

drop policy if exists comments_read_accessible_targets on public.comments;
create policy comments_read_accessible_targets
on public.comments for select
to authenticated
using (
  (
    course_id is not null
    and (
      public.is_course_instructor(course_id)
      or public.is_enrolled_in_course(course_id)
    )
    and (
      (
        target_type = 'task'
        and exists (
          select 1
          from public.exercises e
          where e.id = target_id
            and e.course_id = comments.course_id
        )
      )
      or (
        target_type = 'material'
        and exists (
          select 1
          from public.presentations p
          where p.id = target_id
            and p.course_id = comments.course_id
        )
      )
    )
  )
  or (
    course_id is null
    and target_type = 'material'
    and exists (
      select 1
      from public.learning_materials m
      where m.id = target_id
    )
  )
);

drop policy if exists comments_insert_accessible_targets on public.comments;
create policy comments_insert_accessible_targets
on public.comments for insert
to authenticated
with check (
  author_id = (select auth.uid())
  and (
    (
      course_id is not null
      and (
        public.is_course_instructor(course_id)
        or public.is_enrolled_in_course(course_id)
      )
      and (
        (
          target_type = 'task'
          and exists (
            select 1
            from public.exercises e
            where e.id = target_id
              and e.course_id = comments.course_id
          )
        )
        or (
          target_type = 'material'
          and exists (
            select 1
            from public.presentations p
            where p.id = target_id
              and p.course_id = comments.course_id
          )
        )
      )
    )
    or (
      course_id is null
      and target_type = 'material'
      and exists (
        select 1
        from public.learning_materials m
        where m.id = target_id
      )
    )
  )
);

drop policy if exists comments_delete_author_or_course_owner on public.comments;
create policy comments_delete_author_or_course_owner
on public.comments for delete
to authenticated
using (
  author_id = (select auth.uid())
  or (
    course_id is not null
    and public.is_course_instructor(course_id)
  )
);

grant select, insert, delete on public.comments to authenticated;

drop policy if exists profiles_read_comment_authors on public.profiles;
create policy profiles_read_comment_authors
on public.profiles for select
to authenticated
using (
  exists (
    select 1
    from public.comments c
    where c.author_id = profiles.id
  )
);

commit;
