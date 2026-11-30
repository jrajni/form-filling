begin;

create table public.consent_documents (
  id uuid primary key default gen_random_uuid(),
  version text not null unique check (btrim(version) <> ''),
  content text not null check (btrim(content) <> ''),
  source_reference text not null check (btrim(source_reference) <> ''),
  is_current boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index consent_one_current_document on public.consent_documents (is_current) where is_current;

create table public.participant_consent_decisions (
  participant_id uuid not null references public.participants (id),
  document_id uuid not null references public.consent_documents (id),
  actor_id uuid not null references public.profiles (id),
  decision text not null check (decision in ('accepted', 'declined')),
  recorded_at timestamptz not null default clock_timestamp(),
  primary key (participant_id, document_id, decision)
);

alter table public.consent_documents enable row level security;
alter table public.participant_consent_decisions enable row level security;
revoke all on public.consent_documents, public.participant_consent_decisions
  from public, anon, authenticated, service_role;

create function public.preserve_consent_document()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if (new.id, new.version, new.content, new.source_reference, new.created_at)
     is distinct from (old.id, old.version, old.content, old.source_reference, old.created_at) then
    raise exception 'Publish a new version to change a consent document';
  end if;
  return new;
end;
$$;
revoke all on function public.preserve_consent_document() from public, anon, authenticated;
create trigger consent_document_content_immutable before update on public.consent_documents
for each row execute function public.preserve_consent_document();

create function public.read_my_consent_document()
returns table (participant_name text, document_version text, content text, source_reference text,
  document_id uuid, accepted_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select p.full_name, d.version, d.content, d.source_reference, d.id, a.recorded_at
  from public.participants p
  join public.profiles pr on pr.id = p.patient_profile_id and pr.role = 'patient'
  left join public.participant_consent_decisions a on a.participant_id = p.id
    and a.decision = 'accepted' and a.recorded_at = p.digital_consent_at
  join public.consent_documents d on d.id = a.document_id
    or (a.document_id is null and p.status = 'pending' and p.digital_consent_at is null and d.is_current)
  where p.patient_profile_id = (select auth.uid()) and p.status in ('pending', 'active');
$$;

create function public.submit_my_consent(target_document uuid, consent_decision text)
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
  where p.patient_profile_id = patient and p.status = 'pending'
  for update of p;
  if not found then return 'unavailable'; end if;

  if enrollment.digital_consent_at is not null then
    if consent_decision = 'accepted' and exists (
      select 1 from public.participant_consent_decisions a
      where a.participant_id = enrollment.id and a.document_id = target_document
        and a.decision = 'accepted' and a.recorded_at = enrollment.digital_consent_at
    ) then return 'accepted'; end if;
    return 'unavailable';
  end if;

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

create function public.require_accepted_consent_for_activation()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.status = 'active' then
    if tg_op = 'UPDATE' and old.status = 'active' and
      (old.patient_profile_id, old.digital_consent_at) is not distinct from
      (new.patient_profile_id, new.digital_consent_at) then return new; end if;

    if not exists (
      select 1 from public.participant_consent_decisions a
      where a.participant_id = new.id and a.actor_id = new.patient_profile_id
        and a.decision = 'accepted' and a.recorded_at = new.digital_consent_at
    ) then raise exception using errcode = '23514', message = 'An accepted consent document is required'; end if;
  end if;
  return new;
end;
$$;
revoke all on function public.require_accepted_consent_for_activation() from public, anon, authenticated;
create trigger participants_activation_requires_accepted_consent
before insert or update of status, patient_profile_id, digital_consent_at on public.participants
for each row execute function public.require_accepted_consent_for_activation();

revoke all on function public.read_my_consent_document(), public.submit_my_consent(uuid, text)
  from public, anon, authenticated;
grant execute on function public.read_my_consent_document(), public.submit_my_consent(uuid, text) to authenticated;

insert into public.consent_documents (version, source_reference, content, is_current)
values ('diary-consent-v1', 'Patient''s Data collection form with headache diary.pdf, pages 1–3',
$source$Informed Consent Form (WHO-format)

Informed Consent Form (ICF)

This Informed Consent Form is for individuals who will attend the research project conducted at MMIPR, the title of our research project is “Development, validation and feasibility testing of a comprehensive physiotherapy treatment protocol for patients suffering from migraine headache”

Name of Principal Investigator: Shweta Jain

Name of Organization: MMIPR

Name of Sponsor: Nil

This Informed Consent Form has two parts:

•  Information Sheet (to share information about the research with you)

•  Certificate of Consent (for signatures if you agree to take part) You will be given a copy of the full Informed Consent Form.

Information sheet

I, SHWETA JAIN, Ph.D. Scholar, MMIPR is conducting research to establish effect of comprehensive physiotherapy protocol to reduce headache intensity, frequency, duration, disability, and improving quality of life among the patients suffering from migraine headache without aura. I will give you all the detail information about our research and invite you to participate in our research project. You can take your own time to think whether you will participate or not and you can talk to anyone you feel comfortable about the research.

This study will be conducted as part of my Ph.D. thesis. If you have question about this research, you can ask me or supporting staffs associated with this study.

Prior to your participation, I will take your brief medical history to determine your disease and problem, which would make you eligible to participate. You will be asked general information about yourself that will also be recorded. You will be assigned a subject number so that your name will not be associated with any of the findings of the study.

Your participation in this research is voluntary. If you don’t want to participate in this research you will be offered treatment that is routinely given to migraine patients. You have the right to withdraw from the study at any time. All the participants will receive supervised exercise protocol. Treatment protocol will continue for 6 weeks, after that we will record your headache intensity, frequency, duration, disability, and quality of life to see the pre-test and post-test improvement.

There will be no side effects and minimal risks of our intervention. To assure safety of the participant, loud and clear instruction will be provided. We won’t be able to pay your travelling and participation because our project is not funded. The information that we collect from this research project will be kept confidential and will not share with anyone. Any information about you will have a number on it instead of your name. Only the researchers will know what your number. The knowledge that we get from doing this research will be shared with you through community meetings before it is made widely available to the public. There will be small meetings in the community and these will be announced. After these meetings, we will publish the results in order that other interested people may learn from our research.

Certificate of Consent

I have read the foregoing information, or it has been read to me. I have had the opportunity to ask questions about it and any questions that I have asked have been answered to my satisfaction. I consent voluntarily to participate as a participant in this research.

Name of Participant             Signature of Participant
Date                        (Day/Month/Year)

If illiterate

I have witnessed the accurate reading of the consent form to the potential participant, and the individual has had the opportunity to ask questions. I confirm that the individual has given consent freely.

Name of Witness                   AND    Thumb print of participant
Signature of witness
Date                      (Day/Month/Year)

Name of Researcher/person taking the consent
Signature of Researcher /person taking the consent
Date                       (Day/Month/Year)$source$, true);

commit;
