begin;

create type public.app_role as enum ('patient', 'researcher');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now()
);

create table public.participants (
  id uuid primary key default gen_random_uuid(),
  subject_number text not null unique check (
    subject_number <> '' and subject_number = btrim(subject_number)
  ),
  patient_profile_id uuid not null unique references public.profiles (id),
  enrollment_date date not null,
  researcher_id uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (patient_profile_id <> researcher_id)
);

create index participants_researcher_id_idx on public.participants (researcher_id);

create function public.set_participant_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function public.set_participant_updated_at() from public, anon, authenticated;

create trigger participants_set_updated_at
before update on public.participants
for each row execute function public.set_participant_updated_at();

alter table public.profiles enable row level security;
alter table public.participants enable row level security;

-- Strip default Supabase grants, including any direct table write grants.
revoke all on table public.profiles, public.participants from public, anon, authenticated;
grant select on table public.profiles, public.participants to authenticated;

create policy profiles_select_own
on public.profiles for select to authenticated
using (id = (select auth.uid()));

-- These lookups read only the caller's profile. Profile RLS has no dependency
-- on participants, so neither policy path is recursive.
create policy participants_select_own_patient
on public.participants for select to authenticated
using (
  patient_profile_id = (select auth.uid())
  and (select role from public.profiles where id = (select auth.uid())) = 'patient'
);

create policy participants_select_assigned_researcher
on public.participants for select to authenticated
using (
  researcher_id = (select auth.uid())
  and (select role from public.profiles where id = (select auth.uid())) = 'researcher'
);

commit;
