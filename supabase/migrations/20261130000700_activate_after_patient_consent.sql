begin;

alter table public.participants
  add column activated_from_consent boolean not null default false,
  drop constraint participant_active_requires_verified_identity,
  drop constraint participants_active_requires_review_audit,
  add constraint participant_active_requires_registered_profile check (
    status <> 'active' or patient_profile_id is not null
  ) not valid,
  add constraint participant_active_requires_activation_audit check (
    status <> 'active' or (
      activated_at is not null and activated_at >= digital_consent_at and (
        (activated_from_consent and activated_by is null) or
        (not activated_from_consent and identity_verified_at is not null
          and identity_verified_by is not null and activated_by is not null
          and activated_by = identity_verified_by and activated_at >= identity_verified_at)
      )
    )
  ) not valid;

create function public.activate_after_recorded_consent()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if old.status = 'pending' and new.status = 'pending' and new.digital_consent_at is not null
    and exists (
      select 1
      from public.participant_consent_decisions decision
      join public.profiles patient on patient.id = decision.actor_id and patient.role = 'patient'
      where decision.participant_id = new.id and decision.actor_id = new.patient_profile_id
        and decision.decision = 'accepted' and decision.recorded_at = new.digital_consent_at
    ) then
    new.status := 'active';
    new.activated_from_consent := true;
    new.activated_at := clock_timestamp();
    new.activated_by := null;
  end if;
  return new;
end;
$$;

revoke all on function public.activate_after_recorded_consent() from public, anon, authenticated;

-- Alphabetically runs before participants_activation_requires_accepted_consent.
create trigger participants_activate_after_consent
before update of digital_consent_at on public.participants
for each row execute function public.activate_after_recorded_consent();

-- Release previously accepted pending enrollments only when matching consent evidence exists.
update public.participants p set digital_consent_at = p.digital_consent_at
where p.status = 'pending' and exists (
  select 1 from public.participant_consent_decisions d
  join public.profiles patient on patient.id = d.actor_id and patient.role = 'patient'
  where d.participant_id = p.id and d.actor_id = p.patient_profile_id
    and d.decision = 'accepted' and d.recorded_at = p.digital_consent_at
);

-- Keep the original enrollment lock and allow exact acceptance retries after activation.
create or replace function public.submit_my_consent(target_document uuid, consent_decision text)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  patient uuid := auth.uid();
  enrollment public.participants%rowtype;
  accepted_at timestamptz;
begin
  if consent_decision is null or consent_decision not in ('accepted', 'declined') then return 'unavailable'; end if;
  select p.* into enrollment from public.participants p
  join public.profiles pr on pr.id = p.patient_profile_id and pr.role = 'patient'
  where p.patient_profile_id = patient and p.status in ('pending', 'active')
  for update of p;
  if not found then return 'unavailable'; end if;

  if enrollment.digital_consent_at is not null then
    if consent_decision = 'accepted' and exists (
      select 1 from public.participant_consent_decisions a
      where a.participant_id = enrollment.id and a.document_id = target_document
        and a.actor_id = patient and a.decision = 'accepted' and a.recorded_at = enrollment.digital_consent_at
    ) then return 'accepted'; end if;
    return 'unavailable';
  end if;

  if enrollment.status <> 'pending' then return 'unavailable'; end if;

  perform 1 from public.consent_documents where id = target_document and is_current for share;
  if not found then return 'unavailable'; end if;

  insert into public.participant_consent_decisions (participant_id, document_id, actor_id, decision)
  values (enrollment.id, target_document, patient, consent_decision)
  on conflict (participant_id, document_id, decision) do nothing
  returning recorded_at into accepted_at;

  if consent_decision = 'accepted' then
    update public.participants set digital_consent_at = accepted_at where id = enrollment.id;
  end if;
  return consent_decision;
end;
$$;

commit;
