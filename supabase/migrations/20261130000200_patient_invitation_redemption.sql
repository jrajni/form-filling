begin;

alter table public.registration_invites add column redemption_claim uuid unique;
create unique index registration_one_claim_per_participant
  on public.registration_invites (participant_id)
  where redemption_claim is not null and redeemed_at is null and revoked_at is null;

alter table public.participants add column digital_consent_at timestamptz;
-- Preserve existing active rows. Future activation requires recorded consent.
alter table public.participants add constraint participant_active_requires_digital_consent
  check (status <> 'active' or digital_consent_at is not null) not valid;

create table public.registration_rate_limits (
  bucket text primary key,
  window_start timestamptz not null,
  attempts integer not null
);
alter table public.registration_rate_limits enable row level security;
revoke all on public.registration_rate_limits from public, anon, authenticated, service_role;

create function public.inspect_registration_invite(invite_digest text, claim uuid default null)
returns table (outcome text, mobile text)
language plpgsql security definer set search_path = ''
as $$
declare
  current_window timestamptz := date_trunc('minute', clock_timestamp());
  counter integer;
  invitation public.registration_invites%rowtype;
begin
  delete from public.registration_rate_limits where window_start < current_window - interval '1 hour';
  insert into public.registration_rate_limits as bucket values ('global', current_window, 1)
  on conflict on constraint registration_rate_limits_pkey do update
    set attempts = case when bucket.window_start >= current_window then bucket.attempts + 1 else 1 end,
        window_start = greatest(bucket.window_start, current_window)
  returning attempts into counter;
  if counter > 120 then
    return query select 'limited', null::text;
    return;
  end if;

  select i.* into invitation
  from public.registration_invites i
  join public.participants p on p.id = i.participant_id
  where i.token_hash = invite_digest and i.revoked_at is null and i.redeemed_at is null
    and i.redemption_claim is null and i.expires_at > clock_timestamp()
    and i.invited_phone_e164 ~ '^[+]91[6-9][0-9]{9}$'
    and (p.mobile_e164 is null or p.mobile_e164 = i.invited_phone_e164)
    and p.status = 'pending' and p.patient_profile_id is null;
  if not found then
    return query select 'unavailable', null::text;
    return;
  end if;

  insert into public.registration_rate_limits as bucket values (invite_digest, current_window, 1)
  on conflict on constraint registration_rate_limits_pkey do update
    set attempts = case when bucket.window_start >= current_window then bucket.attempts + 1 else 1 end,
        window_start = greatest(bucket.window_start, current_window)
  returning attempts into counter;
  if counter > 10 then
    return query select 'limited', null::text;
    return;
  end if;

  if claim is not null then
    begin
      update public.registration_invites
        set redemption_claim = claim
        where id = invitation.id and redemption_claim is null and revoked_at is null
          and redeemed_at is null and expires_at > clock_timestamp();
      if not found then
        return query select 'unavailable', null::text;
        return;
      end if;
    exception when unique_violation then
      return query select 'unavailable', null::text;
      return;
    end;
  end if;
  return query select 'ready', invitation.invited_phone_e164;
end;
$$;

create function public.finish_registration_invite(claim uuid, auth_user_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  invitation public.registration_invites%rowtype;
begin
  select * into invitation
  from public.registration_invites
  where redemption_claim = claim and redeemed_at is null and revoked_at is null
  for update;
  if not found then return false; end if;

  -- Only the trusted caller may release a definitively failed Auth attempt.
  if auth_user_id is null then
    update public.registration_invites set redemption_claim = null where id = invitation.id;
    return true;
  end if;

  if invitation.expires_at <= clock_timestamp() or not exists (
    select 1 from auth.users u where u.id = auth_user_id
      and '+' || ltrim(u.phone, '+') = invitation.invited_phone_e164
      and u.raw_app_meta_data ->> 'registration_claim_id' = claim::text
  ) then return false; end if;

  perform 1 from public.participants
  where id = invitation.participant_id and status = 'pending' and patient_profile_id is null
  for update;
  if not found then return false; end if;

  insert into public.profiles (id, role) values (auth_user_id, 'patient');
  update public.participants set patient_profile_id = auth_user_id where id = invitation.participant_id;
  update public.registration_invites set redeemed_at = clock_timestamp() where id = invitation.id;
  return true;
end;
$$;

create function public.has_pending_patient_onboarding()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.participants p join public.profiles pr on pr.id = p.patient_profile_id
    where p.patient_profile_id = (select auth.uid()) and pr.role = 'patient' and p.status = 'pending'
  );
$$;

revoke all on function public.inspect_registration_invite(text, uuid), public.finish_registration_invite(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.inspect_registration_invite(text, uuid), public.finish_registration_invite(uuid, uuid)
  to service_role;
revoke all on function public.has_pending_patient_onboarding() from public, anon, authenticated;
grant execute on function public.has_pending_patient_onboarding() to authenticated;

commit;
