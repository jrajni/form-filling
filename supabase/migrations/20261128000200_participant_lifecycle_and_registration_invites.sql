begin;

create type public.participant_status as enum ('pending', 'active', 'withdrawn');

alter table public.participants
  alter column patient_profile_id drop not null,
  add column status public.participant_status not null default 'pending',
  add column identity_verified_at timestamptz,
  add column withdrawn_at timestamptz,
  add constraint participant_active_requires_verified_identity check (
    status <> 'active' or (patient_profile_id is not null and identity_verified_at is not null)
  ),
  add constraint participant_withdrawal_timestamp_matches_status check (
    (status = 'withdrawn') = (withdrawn_at is not null)
  ),
  add constraint participants_id_researcher_key unique (id, researcher_id);

alter policy participants_select_own_patient on public.participants
using (
  patient_profile_id = (select auth.uid())
  and status = 'active'
  and (select role from public.profiles where id = (select auth.uid())) = 'patient'
);

create table public.registration_invites (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null,
  researcher_id uuid not null,
  invited_phone_e164 text not null check (invited_phone_e164 ~ '^[+][1-9][0-9]{6,14}$'),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  redeemed_at timestamptz,
  constraint registration_invite_assigned_researcher
    foreign key (participant_id, researcher_id) references public.participants (id, researcher_id),
  check (expires_at > created_at),
  check (revoked_at is null or revoked_at >= created_at),
  check (redeemed_at is null or (redeemed_at >= created_at and redeemed_at < expires_at)),
  check (revoked_at is null or redeemed_at is null)
);

create index registration_invites_participant_idx on public.registration_invites (participant_id);

-- Revocation or redemption is terminal. Serialize competing updates on the row.
create function public.enforce_registration_invite_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.revoked_at is not null or old.redeemed_at is not null then
    raise exception 'Registration invitation is already closed';
  end if;
  if (new.id, new.participant_id, new.researcher_id, new.invited_phone_e164,
      new.token_hash, new.created_at, new.expires_at)
     is distinct from
     (old.id, old.participant_id, old.researcher_id, old.invited_phone_e164,
      old.token_hash, old.created_at, old.expires_at) then
    raise exception 'Registration invitation identity cannot change';
  end if;
  if new.redeemed_at is not null then
    new.redeemed_at := clock_timestamp();
  end if;
  return new;
end;
$$;

revoke execute on function public.enforce_registration_invite_transition() from public, anon, authenticated;

create trigger registration_invites_enforce_transition
before update on public.registration_invites
for each row execute function public.enforce_registration_invite_transition();

alter table public.registration_invites enable row level security;
revoke all on table public.registration_invites from public, anon, authenticated;

commit;
