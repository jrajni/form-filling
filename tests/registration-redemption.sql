-- Run on a disposable migrated database with auth.uid() backed by request claims.
begin;
insert into auth.users (id, phone, raw_app_meta_data) values
  ('11111111-1111-4111-8111-111111111111', null, '{}'),
  ('22222222-2222-4222-8222-222222222222', '916000000001',
    '{"registration_claim_id":"33333333-3333-4333-8333-333333333331"}');

insert into public.profiles (id, role) values ('11111111-1111-4111-8111-111111111111', 'researcher');
insert into public.participants (subject_number, researcher_id, enrollment_date, mobile_e164)
select 'TEST-' || n, '11111111-1111-4111-8111-111111111111', current_date, '+91600000000' || n
from generate_series(1, 4) n;

insert into public.registration_invites
  (participant_id, researcher_id, invited_phone_e164, token_hash, created_at, expires_at, revoked_at)
select id, researcher_id, mobile_e164, repeat(right(subject_number, 1), 64), now() - interval '1 day',
  case when subject_number = 'TEST-2' then now() - interval '1 hour' else now() + interval '1 hour' end,
  case when subject_number = 'TEST-3' then now() end
from public.participants where researcher_id = '11111111-1111-4111-8111-111111111111';

set local role authenticated;
do $$
begin
  perform public.inspect_registration_invite(repeat('1', 64));
  raise exception 'Ordinary session accessed a private RPC';
exception when insufficient_privilege then null;
end;
$$;

reset role;
set local role service_role;
do $$
declare
  claim_id uuid := '33333333-3333-4333-8333-333333333331';
  contender uuid := '33333333-3333-4333-8333-333333333332';
  user_id uuid := '22222222-2222-4222-8222-222222222222';
begin
  if (select mobile from public.inspect_registration_invite(repeat('1', 64))) <> '+916000000001'
    or (select outcome from public.inspect_registration_invite(repeat('0', 64))) <> 'unavailable'
    or (select outcome from public.inspect_registration_invite(repeat('2', 64))) <> 'unavailable'
    or (select outcome from public.inspect_registration_invite(repeat('3', 64))) <> 'unavailable'
  then raise exception 'Preview or invalid invitation handling failed'; end if;

  if (select outcome from public.inspect_registration_invite(repeat('1', 64), claim_id)) <> 'ready'
    or (select outcome from public.inspect_registration_invite(repeat('1', 64), contender)) <> 'unavailable'
  then raise exception 'Competing claim was not rejected'; end if;

  if public.finish_registration_invite(contender, user_id)
    or not public.finish_registration_invite(claim_id, user_id)
    or public.finish_registration_invite(claim_id, user_id)
    or (select outcome from public.inspect_registration_invite(repeat('1', 64))) <> 'unavailable'
  then raise exception 'Finalization or single-use handling failed'; end if;

  if (select outcome from public.inspect_registration_invite(repeat('4', 64), contender)) <> 'ready'
    or public.finish_registration_invite(contender, user_id)
    or not public.finish_registration_invite(contender, null)
  then raise exception 'Auth mismatch or claim release handling failed'; end if;

  for n in 1..8 loop
    perform public.inspect_registration_invite(repeat('4', 64));
  end loop;
  if (select outcome from public.inspect_registration_invite(repeat('4', 64))) <> 'ready'
    or (select outcome from public.inspect_registration_invite(repeat('4', 64))) <> 'limited'
  then raise exception 'Per-invitation rate limit failed'; end if;

  for n in 1..120 loop
    perform public.inspect_registration_invite(repeat('0', 64));
  end loop;
  if (select outcome from public.inspect_registration_invite(repeat('0', 64))) <> 'limited'
  then raise exception 'Global rate limit failed'; end if;
end;
$$;

reset role;
do $$
begin
  if not exists (
    select 1 from public.participants p join public.profiles pr on pr.id = p.patient_profile_id
    where p.subject_number = 'TEST-1' and p.status = 'pending' and pr.role = 'patient'
  ) then raise exception 'Pending enrollment was not linked'; end if;

  begin
    update public.participants set status = 'active', identity_verified_at = now() where subject_number = 'TEST-1';
    raise exception 'Activation without consent unexpectedly succeeded';
  exception when check_violation then null;
  end;
end;
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
do $$
begin
  if not public.has_pending_patient_onboarding() or exists (select 1 from public.participants)
  then raise exception 'Pending patient access was incorrect'; end if;
end;
$$;
rollback;
