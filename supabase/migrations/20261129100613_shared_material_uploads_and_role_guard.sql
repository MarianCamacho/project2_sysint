begin;

insert into storage.buckets (
  id,
  name,
  public,
  allowed_mime_types
)
values (
  'shared-materials',
  'shared-materials',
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

drop policy if exists "Authenticated users can read shared material files"
  on storage.objects;
create policy "Authenticated users can read shared material files"
on storage.objects for select
to authenticated
using (bucket_id = 'shared-materials');

drop policy if exists "Users can upload own shared material files"
  on storage.objects;
create policy "Users can upload own shared material files"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'shared-materials'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Users can remove own unlinked shared material files"
  on storage.objects;
create policy "Users can remove own unlinked shared material files"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'shared-materials'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and not exists (
    select 1
    from public.learning_materials m
    where m.storage_path = name
  )
);

create or replace function public.prevent_profile_role_self_change()
returns trigger
language plpgsql
security invoker
set search_path = public, auth, pg_temp
as $$
begin
  if new.role is distinct from old.role
    and (select auth.uid()) = old.id then
    raise exception 'Account role can only be changed by an administrator'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.prevent_profile_role_self_change()
  from public, anon, authenticated;

drop trigger if exists prevent_profile_role_self_change on public.profiles;
create trigger prevent_profile_role_self_change
before update of role on public.profiles
for each row
execute function public.prevent_profile_role_self_change();

commit;
