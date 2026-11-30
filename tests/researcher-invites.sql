-- Run on a disposable migrated PostgreSQL/Supabase database. All fixtures roll back.
begin;

insert into auth.users (id) values
  ('75df9ad6-56a0-4101-bf34-ce69ac521201'),
  ('75df9ad6-56a0-4101-bf34-ce69ac521202'),
  ('75df9ad6-56a0-4101-bf34-ce69ac521203');

insert into public.profiles (id, role) values
  ('75df9ad6-56a0-4101-bf34-ce69ac521201', 'researcher'),
  ('75df9ad6-56a0-4101-bf34-ce69ac521202', 'researcher'),
  ('75df9ad6-56a0-4101-bf34-ce69ac521203', 'patient');

set local role anon;
do $$
begin
  perform public.add_patient_with_invite('Synthetic Test', '+916000000001', repeat('a', 64));
  raise exception 'Anonymous issuance unexpectedly succeeded';
exception when insufficient_privilege then
  null;
end;
$$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '75df9ad6-56a0-4101-bf34-ce69ac521203', true);
do $$
begin
  perform public.add_patient_with_invite('Synthetic Test', '+916000000001', repeat('a', 64));
  raise exception 'Patient issuance unexpectedly succeeded';
exception when insufficient_privilege then
  null;
end;
$$;

select set_config('request.jwt.claim.sub', '75df9ad6-56a0-4101-bf34-ce69ac521201', true);
do $$
declare
  subject text;
  expiry timestamptz;
begin
  select subject_number, expires_at into strict subject, expiry
  from public.add_patient_with_invite(' Synthetic Test ', '+916000000001', repeat('a', 64));

  if expiry <> now() + interval '48 hours' or not exists (
    select 1 from public.participants where subject_number = subject
      and status = 'pending' and full_name = 'Synthetic Test' and patient_profile_id is null
  ) then
    raise exception 'Pending participant or invitation expiry is incorrect';
  end if;

  begin
    perform public.add_patient_with_invite('Duplicate Phone', '+916000000001', repeat('b', 64));
    raise exception 'Duplicate mobile unexpectedly accepted';
  exception when unique_violation then null;
  end;

  begin
    perform public.add_patient_with_invite('Duplicate Hash', '+916000000002', repeat('a', 64));
    raise exception 'Duplicate hash unexpectedly accepted';
  exception when unique_violation then null;
  end;

  if (select count(*) from public.participants) <> 1 then
    raise exception 'Failed invitation left a participant behind';
  end if;

  begin
    perform token_hash from public.registration_invites;
    raise exception 'Authenticated invitation reads unexpectedly allowed';
  exception when insufficient_privilege then null;
  end;
end;
$$;

select set_config('request.jwt.claim.sub', '75df9ad6-56a0-4101-bf34-ce69ac521202', true);
do $$
declare
  other_subject text;
begin
  if exists (select 1 from public.participants) then
    raise exception 'Researcher read another researcher''s participants';
  end if;
  select subject_number into strict other_subject
  from public.add_patient_with_invite('Another Patient', '+916000000003', repeat('c', 64));
  if (select count(*) from public.participants) <> 1 then
    raise exception 'Assigned list count is incorrect';
  end if;
end;
$$;

reset role;
do $$
begin
  if (select count(distinct subject_number) from public.participants
      where researcher_id in ('75df9ad6-56a0-4101-bf34-ce69ac521201', '75df9ad6-56a0-4101-bf34-ce69ac521202')) <> 2 then
    raise exception 'Expected distinct subject numbers across researchers';
  end if;
end;
$$;
rollback;
