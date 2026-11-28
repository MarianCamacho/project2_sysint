begin;

alter table public.profiles
  add column if not exists contact_number text,
  add column if not exists college_program text,
  add column if not exists year_level text default '1st Year';

grant select (contact_number, college_program, year_level)
  on public.profiles to authenticated;
grant update (contact_number, college_program, year_level)
  on public.profiles to authenticated;

commit;
