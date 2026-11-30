-- Disposable database after the direct-to-diary migration. All fixtures roll back.
begin;
insert into auth.users (id) values
  ('11111111-cccc-4111-8111-111111111111'),
  ('22222222-cccc-4222-8222-222222222222');
insert into public.profiles (id, role) values
  ('11111111-cccc-4111-8111-111111111111', 'researcher'),
  ('22222222-cccc-4222-8222-222222222222', 'patient');
insert into public.participants (id, subject_number, full_name, patient_profile_id, researcher_id, enrollment_date)
values ('44444444-cccc-4444-8444-444444444444', 'TEST-CONSENT-ACTIVATE', 'Synthetic',
  '22222222-cccc-4222-8222-222222222222', '11111111-cccc-4111-8111-111111111111', current_date);

-- Timestamp-only writes cannot bypass the recorded-consent requirement.
update public.participants set digital_consent_at = clock_timestamp() where subject_number = 'TEST-CONSENT-ACTIVATE';
do $$
begin
  if (select status from public.participants where subject_number = 'TEST-CONSENT-ACTIVATE') <> 'pending'
  then raise exception 'Timestamp alone activated an enrollment'; end if;
end;
$$;
update public.participants set digital_consent_at = null where subject_number = 'TEST-CONSENT-ACTIVATE';

set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-cccc-4222-8222-222222222222', true);
do $$
declare
  document uuid := (select document_id from public.read_my_consent_document());
  response text;
begin
  if document is null then raise exception 'Consent document unavailable'; end if;
  response := public.submit_my_consent(document, 'declined');
  if response <> 'declined' or exists (select 1 from public.participants)
  then raise exception 'Declining unexpectedly opened diary access'; end if;
  response := public.submit_my_consent(document, 'accepted');
  if response <> 'accepted' then raise exception 'Consent was not recorded'; end if;
  if not exists (
    select 1 from public.participants where subject_number = 'TEST-CONSENT-ACTIVATE'
      and status = 'active' and activated_from_consent and activated_at >= digital_consent_at
      and activated_by is null and identity_verified_by is null
  ) then raise exception 'Consent did not open immediate audited diary access'; end if;
  if (select accepted_at from public.read_my_consent_document()) is null
  then raise exception 'Accepted copy unavailable'; end if;
  if has_function_privilege('authenticated', 'public.review_assigned_participant(uuid,text)', 'EXECUTE')
  then raise exception 'Retired review operation still callable'; end if;
end;
$$;
rollback;
