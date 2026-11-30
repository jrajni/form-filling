begin;

alter table public.participants
  add column full_name text check (char_length(btrim(full_name)) between 1 and 120),
  add column mobile_e164 text check (mobile_e164 ~ '^[+]91[6-9][0-9]{9}$'),
  add constraint participants_researcher_mobile_key unique (researcher_id, mobile_e164);

create sequence public.participant_subject_number_seq;
revoke all on sequence public.participant_subject_number_seq from public, anon, authenticated;

create function public.add_patient_with_invite(
  patient_name text,
  patient_mobile text,
  invitation_hash text
)
returns table (subject_number text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  researcher uuid := auth.uid();
  new_participant_id uuid;
  new_subject text;
  valid_until timestamptz := now() + interval '48 hours';
begin
  if researcher is null or not exists (
    select 1 from public.profiles where id = researcher and role = 'researcher'
  ) then
    raise exception using errcode = '42501', message = 'Researcher access required';
  end if;

  if patient_name is null or char_length(btrim(patient_name)) not between 1 and 120
    or patient_mobile is null or patient_mobile !~ '^[+]91[6-9][0-9]{9}$'
    or invitation_hash is null or invitation_hash !~ '^[0-9a-f]{64}$'
  then
    raise exception using errcode = '22023', message = 'Invalid patient or invitation fields';
  end if;

  -- Also recognize invitations issued before participants had a mobile column.
  if exists (
    select 1 from public.registration_invites
    where researcher_id = researcher and invited_phone_e164 = patient_mobile
  ) then
    raise exception using errcode = '23505', message = 'Patient mobile already registered';
  end if;

  loop
    new_subject := 'PR-' || nextval('public.participant_subject_number_seq'::regclass);
    insert into public.participants (subject_number, full_name, mobile_e164, researcher_id, enrollment_date)
    values (new_subject, btrim(patient_name), patient_mobile, researcher,
      (now() at time zone 'Asia/Kolkata')::date)
    on conflict on constraint participants_subject_number_key do nothing
    returning id into new_participant_id;
    exit when new_participant_id is not null;
  end loop;

  insert into public.registration_invites (
    participant_id, researcher_id, invited_phone_e164, token_hash, expires_at
  ) values (new_participant_id, researcher, patient_mobile, invitation_hash, valid_until);

  return query select new_subject, valid_until;
end;
$$;

revoke all on function public.add_patient_with_invite(text, text, text)
  from public, anon, authenticated;
grant execute on function public.add_patient_with_invite(text, text, text) to authenticated;

commit;
