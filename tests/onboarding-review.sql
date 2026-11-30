-- Synthetic local fixtures. Run after all migrations on a disposable database.
begin;

insert into auth.users (id) values
  ('11111111-aaaa-4111-8111-111111111111'),
  ('22222222-aaaa-4222-8222-222222222222'),
  ('33333333-aaaa-4333-8333-333333333333');
insert into public.profiles (id, role) values
  ('11111111-aaaa-4111-8111-111111111111', 'researcher'),
  ('22222222-aaaa-4222-8222-222222222222', 'researcher'),
  ('33333333-aaaa-4333-8333-333333333333', 'patient');
insert into public.participants (id, subject_number, researcher_id, enrollment_date)
values ('44444444-aaaa-4444-8444-444444444444', 'TEST-REVIEW', '11111111-aaaa-4111-8111-111111111111', current_date);

do $$
begin
  if (select onboarding_stage from public.participants where subject_number = 'TEST-REVIEW') <> 'invited'
  then raise exception 'Expected invited stage'; end if;
end;
$$;

update public.participants set patient_profile_id = '33333333-aaaa-4333-8333-333333333333'
where subject_number = 'TEST-REVIEW';
insert into public.registration_invites
  (participant_id, researcher_id, invited_phone_e164, token_hash, expires_at, redeemed_at)
values ('44444444-aaaa-4444-8444-444444444444', '11111111-aaaa-4111-8111-111111111111',
  '+916000000001', repeat('8',64), now() + interval '1 hour', now());

set local role authenticated;
select set_config('request.jwt.claim.sub', '33333333-aaaa-4333-8333-333333333333', true);
do $$
declare
  participant uuid := '44444444-aaaa-4444-8444-444444444444';
begin
  if public.patient_pending_onboarding() <> 'registered'
    or public.patient_pending_onboarding(true) <> 'awaiting_consent'
    or public.review_assigned_participant(participant, 'verify_identity') <> 'unavailable'
    or public.review_assigned_participant(participant, 'activate') <> 'unavailable'
    or public.assigned_participant_redeemed_at(participant) is not null
    or exists (select 1 from public.participants)
  then raise exception 'Unexpected patient privileges or stages'; end if;
end;
$$;

select set_config('request.jwt.claim.sub', '22222222-aaaa-4222-8222-222222222222', true);
do $$
declare
  participant uuid := '44444444-aaaa-4444-8444-444444444444';
begin
  if public.assigned_participant_redeemed_at(participant) is not null
    or public.review_assigned_participant(participant, 'verify_identity') <> 'unavailable'
    or public.review_assigned_participant(participant, 'activate') <> 'unavailable'
  then raise exception 'Unassigned researcher gained access'; end if;
end;
$$;

select set_config('request.jwt.claim.sub', '11111111-aaaa-4111-8111-111111111111', true);
do $$
declare
  participant uuid := '44444444-aaaa-4444-8444-444444444444';
begin
  if public.assigned_participant_redeemed_at(participant) is distinct from now()
    or public.review_assigned_participant(participant, 'activate') <> 'consent_required'
  then raise exception 'Assigned review or consent gate failed'; end if;
end;
$$;

-- Simulate future approved consent capture as a trusted fixture only.
reset role;
update public.participants set digital_consent_at = clock_timestamp()
where subject_number = 'TEST-REVIEW';
do $$
begin
  begin
    update public.participants set status = 'active', identity_verified_at = clock_timestamp()
    where subject_number = 'TEST-REVIEW';
    raise exception 'Activation bypassed the audit constraint';
  exception when check_violation then null;
  end;
end;
$$;

set local role authenticated;
do $$
declare
  participant uuid := '44444444-aaaa-4444-8444-444444444444';
begin
  if (select onboarding_stage from public.participants where id = participant) <> 'awaiting_approval'
    or public.review_assigned_participant(participant, 'activate') <> 'verification_required'
    or public.review_assigned_participant(participant, 'verify_identity') <> 'verified'
    or public.review_assigned_participant(participant, 'activate') <> 'activated'
    or public.review_assigned_participant(participant, 'activate') <> 'unavailable'
  then raise exception 'Verification or activation flow failed'; end if;

  if not exists (
    select 1 from public.participants where id = participant and onboarding_stage = 'active'
      and activated_by = auth.uid() and identity_verified_by = auth.uid()
      and activated_at >= identity_verified_at and activated_at >= digital_consent_at
  ) then raise exception 'Verification and activation audit values incorrect'; end if;
end;
$$;

select set_config('request.jwt.claim.sub', '33333333-aaaa-4333-8333-333333333333', true);
do $$
begin
  if public.patient_pending_onboarding() is not null
    or not exists (select 1 from public.participants where onboarding_stage = 'active')
  then raise exception 'Activated patient should reach active records'; end if;
end;
$$;
rollback;
