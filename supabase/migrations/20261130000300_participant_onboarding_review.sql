begin;

alter table public.participants
  add column onboarding_started_at timestamptz,
  add column identity_verified_by uuid references public.profiles (id),
  add column activated_at timestamptz,
  add column activated_by uuid references public.profiles (id),
  add column onboarding_stage text generated always as (
    case
      when status = 'active' then 'active'
      when status = 'withdrawn' then 'withdrawn'
      when patient_profile_id is null then 'invited'
      when digital_consent_at is not null then 'awaiting_approval'
      when onboarding_started_at is null then 'registered'
      else 'awaiting_consent'
    end
  ) stored,
  add constraint participants_active_requires_review_audit check (
    status <> 'active' or (
      identity_verified_by is not null and activated_at is not null and activated_by is not null
      and activated_by = identity_verified_by
      and activated_at >= greatest(identity_verified_at, digital_consent_at)
    )
  ) not valid;

create function public.patient_pending_onboarding(mark_started boolean default false)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  patient uuid := auth.uid();
  stage text;
begin
  if patient is null or not exists (
    select 1 from public.profiles where id = patient and role = 'patient'
  ) then return null; end if;

  if mark_started then
    update public.participants set onboarding_started_at = clock_timestamp()
    where patient_profile_id = patient and status = 'pending' and onboarding_started_at is null;
  end if;

  select onboarding_stage into stage from public.participants
  where patient_profile_id = patient and status = 'pending';
  return stage;
end;
$$;

create function public.assigned_participant_redeemed_at(target_id uuid)
returns timestamptz
language sql stable security definer set search_path = ''
as $$
  select max(i.redeemed_at)
  from public.registration_invites i
  join public.participants p on p.id = i.participant_id
  join public.profiles r on r.id = p.researcher_id
  where p.id = target_id and r.id = (select auth.uid()) and r.role = 'researcher';
$$;

create function public.review_assigned_participant(target_id uuid, review_action text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  researcher uuid := auth.uid();
  participant public.participants%rowtype;
begin
  if researcher is null or not exists (
    select 1 from public.profiles where id = researcher and role = 'researcher'
  ) then return 'unavailable'; end if;

  select * into participant from public.participants
  where id = target_id and researcher_id = researcher
  for update;
  if not found or participant.status <> 'pending' or not exists (
    select 1 from public.profiles where id = participant.patient_profile_id and role = 'patient'
  ) then return 'unavailable'; end if;

  if review_action = 'verify_identity' then
    if participant.identity_verified_by is distinct from researcher or participant.identity_verified_at is null then
      update public.participants
        set identity_verified_at = clock_timestamp(), identity_verified_by = researcher
        where id = participant.id;
    end if;
    return 'verified';
  end if;

  if review_action = 'activate' then
    if participant.digital_consent_at is null then return 'consent_required'; end if;
    if participant.identity_verified_at is null or participant.identity_verified_by is distinct from researcher
    then return 'verification_required'; end if;

    update public.participants
      set status = 'active', activated_at = clock_timestamp(), activated_by = researcher
      where id = participant.id;
    return 'activated';
  end if;

  return 'unavailable';
end;
$$;

revoke all on function public.patient_pending_onboarding(boolean),
  public.assigned_participant_redeemed_at(uuid),
  public.review_assigned_participant(uuid, text) from public, anon, authenticated;
grant execute on function public.patient_pending_onboarding(boolean),
  public.assigned_participant_redeemed_at(uuid),
  public.review_assigned_participant(uuid, text) to authenticated;

commit;
