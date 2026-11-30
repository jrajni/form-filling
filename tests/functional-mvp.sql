-- Synthetic data only. Run on a disposable PostgreSQL database after all migrations.
begin;

insert into auth.users (id) values
  ('11111111-bbbb-4111-8111-111111111111'),
  ('22222222-bbbb-4222-8222-222222222222'),
  ('33333333-bbbb-4333-8333-333333333333'),
  ('55555555-bbbb-4555-8555-555555555555');
insert into public.profiles (id, role) values
  ('11111111-bbbb-4111-8111-111111111111', 'researcher'),
  ('22222222-bbbb-4222-8222-222222222222', 'researcher'),
  ('33333333-bbbb-4333-8333-333333333333', 'patient'),
  ('55555555-bbbb-4555-8555-555555555555', 'patient');
insert into public.participants (id, subject_number, full_name, patient_profile_id, researcher_id, enrollment_date)
values ('44444444-bbbb-4444-8444-444444444444', 'TEST-MVP', 'Synthetic Patient',
  '33333333-bbbb-4333-8333-333333333333', '11111111-bbbb-4111-8111-111111111111', current_date);

set local role authenticated;
select set_config('request.jwt.claim.sub', '33333333-bbbb-4333-8333-333333333333', true);
do $$
declare
  document uuid := (select document_id from public.read_my_consent_document());
begin
  if document is null then raise exception 'Approved consent missing'; end if;
  if public.submit_my_consent(document, 'declined') <> 'declined' or
     (select accepted_at from public.read_my_consent_document()) is not null
  then raise exception 'Decline improperly recorded consent'; end if;

  begin
    perform public.save_my_headache_batch(gen_random_uuid(), '[]');
    raise exception 'Pending patient wrote a diary';
  exception when insufficient_privilege then null;
  end;

  if public.submit_my_consent(document, 'accepted') <> 'accepted'
  then raise exception 'Consent capture failed'; end if;
  if public.submit_my_consent(document, 'accepted') <> 'accepted'
    or (select accepted_at from public.read_my_consent_document()) is null
  then raise exception 'Consent replay or copy failed'; end if;
end;
$$;

select set_config('request.jwt.claim.sub', '11111111-bbbb-4111-8111-111111111111', true);
do $$
declare
  participant uuid := '44444444-bbbb-4444-8444-444444444444';
  assessment uuid;
  questionnaire uuid;
begin
  if (select status from public.participants where id = participant) = 'pending' and (
    public.review_assigned_participant(participant, 'activate') <> 'verification_required'
    or public.review_assigned_participant(participant, 'verify_identity') <> 'verified'
    or public.review_assigned_participant(participant, 'activate') <> 'activated')
  then raise exception 'Consent and activation workflow failed'; end if;
  perform public.record_research_date(participant, 'assessment', 'baseline', current_date - 1);
  perform public.record_research_date(participant, 'treatment', '1', current_date - 1);
  select id into assessment from public.research_assessments where participant_id = participant;
  select id into questionnaire from public.research_questionnaire_versions where instrument = 'assessment-performa';
  perform public.record_questionnaire_response(assessment, questionnaire, '{"age":24,"activating_factors":["Stress"]}', 'completed');
  begin
    perform public.record_questionnaire_response(assessment, questionnaire, '{"vas":11}', 'completed');
    raise exception 'Out-of-range raw answer accepted';
  exception when invalid_parameter_value then null;
  end;
end;
$$;

select set_config('request.jwt.claim.sub', '33333333-bbbb-4333-8333-333333333333', true);
do $$
declare
  batch uuid := '66666666-bbbb-4666-8666-666666666666';
  entries jsonb := '[
   {"startedAt":"2026-01-01T02:30:00Z","endedAt":"2026-01-01T04:30:00Z","intensity":4,"medicationTaken":true,"triggers":["Stress"],"symptoms":[],"medications":[{"name":"Test A","dosage":"1 test unit","relief":true,"minutesToRelief":90},{"name":"Test B","dosage":"2 test units","relief":false}]},
   {"startedAt":"2026-01-01T07:30:00Z","endedAt":"2026-01-01T09:00:00Z","intensity":7,"medicationTaken":false,"triggers":[],"symptoms":[],"medications":[]},
   {"startedAt":"2026-01-01T13:30:00Z","endedAt":"2026-01-01T16:30:00Z","intensity":9,"medicationTaken":false,"triggers":[],"symptoms":[],"medications":[]}
  ]';
begin
  if (select episode_count from public.save_my_headache_batch(batch, entries)) <> 3
  then raise exception 'Episode save failed'; end if;
  if (select episode_count from public.save_my_headache_batch(batch, entries)) <> 3
    or (select count(*) from public.headache_episodes) <> 3
    or (select count(distinct headache_date) from public.headache_episodes) <> 1
    or (select count(*) from public.headache_medications) <> 2
    or exists (select 1 from public.research_assessments)
  then raise exception 'Episode or medication persistence, retry, or patient scope failed'; end if;
end;
$$;

select set_config('request.jwt.claim.sub', '55555555-bbbb-4555-8555-555555555555', true);
do $$
begin
  if exists (select 1 from public.headache_episodes)
    or exists (select 1 from public.read_my_consent_document())
  then raise exception 'Unrelated patient accessed records'; end if;
end;
$$;

select set_config('request.jwt.claim.sub', '22222222-bbbb-4222-8222-222222222222', true);
do $$
begin
  if exists (select 1 from public.headache_episodes) or exists (select 1 from public.headache_medications)
    or exists (select 1 from public.research_assessments)
    or public.record_research_export(array['44444444-bbbb-4444-8444-444444444444'::uuid])
  then raise exception 'Unassigned researcher accessed data'; end if;
end;
$$;

select set_config('request.jwt.claim.sub', '11111111-bbbb-4111-8111-111111111111', true);
do $$
begin
  if (select count(*) from public.headache_episodes) <> 3 or (select count(*) from public.headache_medications) <> 2
    or not exists (select 1 from public.research_questionnaire_responses where raw_answers ->> 'age' = '24')
    or not public.record_research_export(array['44444444-bbbb-4444-8444-444444444444'::uuid])
  then raise exception 'Assigned researcher access or export audit failed'; end if;
end;
$$;
reset role;
update public.participants set status = 'withdrawn', withdrawn_at = now() where subject_number = 'TEST-MVP';
set local role authenticated;
do $$
begin
  if public.record_research_export(array['44444444-bbbb-4444-8444-444444444444'::uuid])
  then raise exception 'Withdrawn participant passed export validation'; end if;
end;
$$;
rollback;
