begin;

create table public.research_assessments (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.participants (id),
  researcher_id uuid not null references public.profiles (id),
  timepoint text not null check (timepoint in ('baseline', 'week_3', 'week_6')),
  assessed_on date not null,
  recorded_at timestamptz not null default now(),
  unique (participant_id, timepoint)
);
create table public.research_treatment_weeks (
  participant_id uuid not null references public.participants (id),
  researcher_id uuid not null references public.profiles (id),
  week smallint not null check (week between 1 and 6),
  recorded_on date not null,
  recorded_at timestamptz not null default now(),
  primary key (participant_id, week)
);
create table public.research_questionnaire_versions (
  id uuid primary key default gen_random_uuid(),
  instrument text not null check (instrument in ('MS-Q', 'MIDAS', 'MSQ', 'physiotherapy-satisfaction', 'assessment-performa', 'initial-trigger-points')),
  version text not null check (btrim(version) <> ''),
  source_reference text not null check (btrim(source_reference) <> ''),
  sections jsonb not null check (jsonb_typeof(sections) = 'array'),
  is_published boolean not null default false,
  unique (instrument, version)
);
create table public.research_questionnaire_responses (
  assessment_id uuid not null references public.research_assessments (id),
  version_id uuid not null references public.research_questionnaire_versions (id),
  researcher_id uuid not null references public.profiles (id),
  raw_answers jsonb not null check (jsonb_typeof(raw_answers) = 'object'),
  status text not null check (status in ('draft', 'completed')),
  recorded_at timestamptz not null default now(),
  primary key (assessment_id, version_id)
);

alter table public.research_assessments enable row level security;
alter table public.research_treatment_weeks enable row level security;
alter table public.research_questionnaire_versions enable row level security;
alter table public.research_questionnaire_responses enable row level security;
revoke all on public.research_assessments, public.research_treatment_weeks,
  public.research_questionnaire_versions, public.research_questionnaire_responses from public, anon, authenticated;
grant select on public.research_assessments, public.research_treatment_weeks,
  public.research_questionnaire_versions, public.research_questionnaire_responses to authenticated;

create policy research_assessments_read on public.research_assessments for select to authenticated using (
  exists (select 1 from public.participants p join public.profiles r on r.id = p.researcher_id
    where p.id = participant_id and r.id = (select auth.uid()) and r.role = 'researcher')
);
create policy research_treatment_read on public.research_treatment_weeks for select to authenticated using (
  exists (select 1 from public.participants p join public.profiles r on r.id = p.researcher_id
    where p.id = participant_id and r.id = (select auth.uid()) and r.role = 'researcher')
);
create policy research_versions_read on public.research_questionnaire_versions for select to authenticated using (
  is_published and exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'researcher')
);
create policy research_responses_read on public.research_questionnaire_responses for select to authenticated using (
  exists (select 1 from public.research_assessments a where a.id = assessment_id)
);

create function public.record_research_date(target_id uuid, record_kind text, period text, actual_date date)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  researcher uuid := auth.uid();
begin
  perform 1 from public.participants p join public.profiles r on r.id = p.researcher_id
  where p.id = target_id and r.id = researcher and r.role = 'researcher' and p.status = 'active'
  for update of p;
  if not found then raise exception using errcode = '42501', message = 'Active assigned enrollment required'; end if;
  if actual_date is null or not isfinite(actual_date) or actual_date > (now() at time zone 'Asia/Kolkata')::date
    then raise exception using errcode = '22023', message = 'Invalid date'; end if;

  if record_kind = 'assessment' and period in ('baseline', 'week_3', 'week_6') then
    insert into public.research_assessments (participant_id, researcher_id, timepoint, assessed_on)
    values (target_id, researcher, period, actual_date)
    on conflict (participant_id, timepoint) do update set assessed_on = excluded.assessed_on,
      researcher_id = excluded.researcher_id, recorded_at = now();
  elsif record_kind = 'treatment' and period in ('1', '2', '3', '4', '5', '6') then
    insert into public.research_treatment_weeks (participant_id, researcher_id, week, recorded_on)
    values (target_id, researcher, period::smallint, actual_date)
    on conflict (participant_id, week) do update set recorded_on = excluded.recorded_on,
      researcher_id = excluded.researcher_id, recorded_at = now();
  else
    raise exception using errcode = '22023', message = 'Invalid period';
  end if;
end;
$$;

create function public.preserve_published_questionnaire()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if old.is_published and new is distinct from old then
    raise exception 'Publish a new questionnaire version to change its definition';
  end if;
  return new;
end;
$$;
revoke all on function public.preserve_published_questionnaire() from public, anon, authenticated;
create trigger research_questionnaire_version_immutable before update on public.research_questionnaire_versions
for each row execute function public.preserve_published_questionnaire();

create function public.record_questionnaire_response(
  target_assessment uuid, target_version uuid, answers jsonb, completion text
)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  researcher uuid := auth.uid();
  definition public.research_questionnaire_versions%rowtype;
  question jsonb;
  answer jsonb;
  recognized integer := 0;
begin
  perform 1 from public.research_assessments a
  join public.participants p on p.id = a.participant_id
  join public.profiles r on r.id = p.researcher_id
  where a.id = target_assessment and r.id = researcher and r.role = 'researcher' and p.status = 'active'
  for update of p;
  if not found then raise exception using errcode = '42501', message = 'Active assigned enrollment required'; end if;

  select * into definition from public.research_questionnaire_versions v
  where v.id = target_version and v.is_published;
  if not found or jsonb_typeof(answers) is distinct from 'object' or completion is null
    or completion not in ('draft', 'completed') or octet_length(answers::text) > 50000
  then raise exception using errcode = '22023', message = 'Invalid questionnaire response'; end if;

  if definition.instrument = 'physiotherapy-satisfaction' and not exists (
    select 1 from public.research_assessments where id = target_assessment and timepoint = 'week_6'
  ) then raise exception using errcode = '22023', message = 'Satisfaction is recorded at the final assessment'; end if;

  if definition.instrument in ('assessment-performa', 'initial-trigger-points') and not exists (
    select 1 from public.research_assessments where id = target_assessment and timepoint = 'baseline'
  ) then raise exception using errcode = '22023', message = 'This assessment belongs to baseline'; end if;

  for question in
    select q.value from jsonb_array_elements(definition.sections) s,
      lateral jsonb_array_elements(s.value -> 'questions') q
  loop
    answer := answers -> (question ->> 'id');
    if answer is null then
      if completion = 'completed' and (question -> 'required') = 'true'::jsonb
      then raise exception using errcode = '22023', message = 'Required questionnaire answer missing'; end if;
      continue;
    end if;
    recognized := recognized + 1;
    if not coalesce(case question ->> 'type'
      when 'text' then jsonb_typeof(answer) = 'string' and char_length(btrim(answer #>> '{}')) between 1 and 2000
      when 'number' then jsonb_typeof(answer) = 'number'
        and ((question ->> 'minimum') is null or (answer #>> '{}')::numeric >= (question ->> 'minimum')::numeric)
        and ((question ->> 'maximum') is null or (answer #>> '{}')::numeric <= (question ->> 'maximum')::numeric)
        and (not coalesce((question ->> 'integer')::boolean, false) or (answer #>> '{}')::numeric = trunc((answer #>> '{}')::numeric))
      when 'choice' then jsonb_typeof(answer) = 'string' and (question -> 'options') @> jsonb_build_array(answer)
      when 'multiple' then jsonb_typeof(answer) = 'array' and (question -> 'options') @> answer
      else false end, false) then
      raise exception using errcode = '22023', message = 'Invalid questionnaire answer';
    end if;
  end loop;
  if recognized <> (select count(*) from jsonb_object_keys(answers))
    then raise exception using errcode = '22023', message = 'Unknown questionnaire answer'; end if;

  insert into public.research_questionnaire_responses (assessment_id, version_id, researcher_id, raw_answers, status)
  values (target_assessment, target_version, researcher, answers, completion)
  on conflict (assessment_id, version_id) do update set raw_answers = excluded.raw_answers, status = excluded.status,
    researcher_id = excluded.researcher_id, recorded_at = now();
end;
$$;

revoke all on function public.record_research_date(uuid, text, text, date),
  public.record_questionnaire_response(uuid, uuid, jsonb, text) from public, anon, authenticated;
grant execute on function public.record_research_date(uuid, text, text, date),
  public.record_questionnaire_response(uuid, uuid, jsonb, text) to authenticated;

create table public.research_export_audit (
  id uuid primary key default gen_random_uuid(),
  researcher_id uuid not null references public.profiles (id),
  participant_count integer not null check (participant_count >= 0),
  exported_at timestamptz not null default clock_timestamp()
);
alter table public.research_export_audit enable row level security;
revoke all on public.research_export_audit from public, anon, authenticated, service_role;

create function public.record_research_export(participant_ids uuid[])
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  researcher uuid := auth.uid();
  authorized_count integer;
begin
  if participant_ids is null or researcher is null or not exists (
    select 1 from public.profiles where id = researcher and role = 'researcher'
  ) then return false; end if;
  select count(*) into authorized_count from (
    select p.id from public.participants p
    where p.researcher_id = researcher and p.status = 'active' and p.id = any(participant_ids)
    for share
  ) eligible;
  if authorized_count <> cardinality(participant_ids) then return false; end if;
  insert into public.research_export_audit (researcher_id, participant_count)
  values (researcher, authorized_count);
  return true;
end;
$$;
revoke all on function public.record_research_export(uuid[]) from public, anon, authenticated;
grant execute on function public.record_research_export(uuid[]) to authenticated;

insert into public.research_questionnaire_versions (instrument, version, source_reference, sections, is_published) values
  ('assessment-performa', 'source-v1', 'Assessment performa for migraine patients.pdf, pages 1–3 and 6–7', $definition$
[
  {
    "title": "Section A: Basic Demographic details",
    "questions": [
      {
        "id": "age",
        "label": "Age",
        "type": "number",
        "minimum": 0,
        "integer": true
      },
      {
        "id": "gender",
        "label": "Gender",
        "type": "choice",
        "options": [
          "Male",
          "Female",
          "Other"
        ]
      },
      {
        "id": "work_nature",
        "label": "Work Nature",
        "type": "choice",
        "options": [
          "Desk job",
          "Field work",
          "Homemaker",
          "Student",
          "Others"
        ]
      },
      {
        "id": "other_work",
        "label": "Others",
        "type": "text"
      }
    ]
  },
  {
    "title": "Section B: Diagnosis History",
    "questions": [
      {
        "id": "diagnosed",
        "label": "Have you ever been diagnosed with migraine by a qualified doctor or healthcare professional?",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "diagnosis_medication",
        "label": "If diagnosed, are you taking any medication for the management of migraine?",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "diagnosis_medication_detail",
        "label": "If yes, which medications you are taking? Since how long and what is the dosage of the medication?",
        "type": "text"
      },
      {
        "id": "attacks_month",
        "label": "How many migraine attacks do you experience per month (on average)?",
        "type": "choice",
        "options": [
          "1–2",
          "3–5",
          ">5"
        ]
      },
      {
        "id": "episode_duration",
        "label": "Duration of each migraine episode",
        "type": "choice",
        "options": [
          "<4 hours",
          "4–24 hours",
          ">24 hours"
        ]
      },
      {
        "id": "vas",
        "label": "Pain intensity during migraine (0–10 Visual Analog Scale)",
        "type": "number",
        "minimum": 0,
        "maximum": 10
      }
    ]
  },
  {
    "title": "Section C: Exclusion check",
    "questions": [
      {
        "id": "psychiatric",
        "label": "Have you ever diagnosed with any Psychiatric conditions like depression, anxiety, schizophrenia, hypnosis, mania and bipolar disorders etc?",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "trauma",
        "label": "Have you ever suffered any trauma to neck or head or any skull defects",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "pregnancy",
        "label": "Are you currently pregnant or feeding your baby",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "surgery",
        "label": "Have you ever had any surgery around neck or head regions",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "systemic",
        "label": "Have you ever diagnosed with any systemic degenerative disease, e.g., rheumatoid arthritis, lupus erythematosus Fibromyalgia syndrome",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "block",
        "label": "Have you received any Anaesthetic block in the previous 6 months",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "prior_treatment",
        "label": "Are you receiving any treatment in neck or head area in past 6 months",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "bp",
        "label": "Have you ever been diagnosed with high blood pressure by a healthcare professional?",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "bp_medication",
        "label": "If yes, are you currently taking any medication for the management",
        "type": "text"
      },
      {
        "id": "neurological",
        "label": "Have you ever been diagnosed with any neurological disorder like epilepsy",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      }
    ]
  },
  {
    "title": "Section D: Head/neck posture assessment in relation to migraine",
    "questions": [
      {
        "id": "screen_time",
        "label": "Daily screen time duration (mobile/laptop/computer)",
        "type": "choice",
        "options": [
          "<2 hours",
          "2–4 hours",
          "4–6 hours",
          ">6 hours"
        ]
      },
      {
        "id": "posture",
        "label": "Do you spend prolonged hours in a one fixed posture?",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "neck_pain",
        "label": "Do you experience neck pain regularly?",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "stiffness",
        "label": "Do you experience pain/stiffness in neck area before or during migraine attacks?",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "area",
        "label": "If yes, which area",
        "type": "text"
      },
      {
        "id": "pain_posture",
        "label": "Do you feel your migraine is associated with neck pain or posture?",
        "type": "choice",
        "options": [
          "Strongly Agree",
          "Agree",
          "Neutral",
          "Disagree",
          "Strongly Disagree"
        ]
      },
      {
        "id": "relieving",
        "label": "How do you manage yourself during migraine (Reliving factors)?",
        "type": "text"
      },
      {
        "id": "previous_physiotherapy",
        "label": "Have you ever taken any physiotherapy treatment for migraine headache?",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "previous_physiotherapy_type",
        "label": "If yes, what type",
        "type": "text"
      }
    ]
  },
  {
    "title": "Headache parameters",
    "questions": [
      {
        "id": "frequency",
        "label": "Fow how many numbers of days per 4 weeks you are having headache?",
        "type": "number",
        "minimum": 0,
        "maximum": 28,
        "integer": true
      },
      {
        "id": "functional_severity",
        "label": "Intensity (functional 5-point scale)",
        "type": "choice",
        "options": [
          "0- No headache",
          "1- Mild headache- a headache that is present but does not limit activity",
          "2- Moderate headache- a headache that limits usual activity by less than 50%",
          "3- Severe Headache- a headache severe enough that usual activity is diminished by 50% or more; however, some activity is possible",
          "4- Disabling– a headache so severe the patient must lie down"
        ]
      },
      {
        "id": "duration",
        "label": "For how many hours your headache lasts in each headache on average?",
        "type": "number",
        "minimum": 0
      }
    ]
  },
  {
    "title": "Activating Factors",
    "questions": [
      {
        "id": "activating_factors",
        "label": "What is your common migraine triggers?",
        "type": "multiple",
        "options": [
          "Stress",
          "Lack of sleep",
          "Menstrual Cycle",
          "Excess of sleep",
          "Bright lights",
          "Loud sounds",
          "Strong emotions",
          "Hormonal changes",
          "Strong smells",
          "Any type of food/drinks",
          "Physical exertion",
          "Postural strain",
          "Neck muscle tension",
          "Weather changes",
          "Dehydration"
        ]
      },
      {
        "id": "other_trigger",
        "label": "Any other trigger",
        "type": "text"
      },
      {
        "id": "strongest",
        "label": "Which trigger do you feel is the most frequent or strongest to initiate your migraine headache?",
        "type": "text"
      }
    ]
  }
]
$definition$, true),
  ('initial-trigger-points', 'source-v1', 'Assessment performa for migraine patients.pdf, pages 6–7', $definition$
[
  {
    "title": "Upper Trapezius · Left",
    "questions": [
      {
        "id": "ut_left_present",
        "label": "Trigger point present",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "ut_left_type",
        "label": "Type of trigger point",
        "type": "choice",
        "options": [
          "latent",
          "active"
        ]
      },
      {
        "id": "ut_left_count",
        "label": "No of trigger points",
        "type": "number",
        "minimum": 0,
        "integer": true
      },
      {
        "id": "ut_left_ppt",
        "label": "Average Pain pressure threshold (kg)",
        "type": "number",
        "minimum": 0
      },
      {
        "id": "ut_left_referred",
        "label": "Any Referred pain",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "ut_left_migraine",
        "label": "Trigger point palpation reproduced migraine symptoms",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      }
    ]
  },
  {
    "title": "Upper Trapezius · Right",
    "questions": [
      {
        "id": "ut_right_present",
        "label": "Trigger point present",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "ut_right_type",
        "label": "Type of trigger point",
        "type": "choice",
        "options": [
          "latent",
          "active"
        ]
      },
      {
        "id": "ut_right_count",
        "label": "No of trigger points",
        "type": "number",
        "minimum": 0,
        "integer": true
      },
      {
        "id": "ut_right_ppt",
        "label": "Average Pain pressure threshold (kg)",
        "type": "number",
        "minimum": 0
      },
      {
        "id": "ut_right_referred",
        "label": "Any Referred pain",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "ut_right_migraine",
        "label": "Trigger point palpation reproduced migraine symptoms",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      }
    ]
  },
  {
    "title": "Sternocleidomastoid (SCM) · Left",
    "questions": [
      {
        "id": "scm_left_present",
        "label": "Trigger point present",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "scm_left_type",
        "label": "Type of trigger point",
        "type": "choice",
        "options": [
          "latent",
          "active"
        ]
      },
      {
        "id": "scm_left_count",
        "label": "No of trigger points",
        "type": "number",
        "minimum": 0,
        "integer": true
      },
      {
        "id": "scm_left_ppt",
        "label": "Average Pain pressure threshold (kg)",
        "type": "number",
        "minimum": 0
      },
      {
        "id": "scm_left_referred",
        "label": "Any Referred pain",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "scm_left_migraine",
        "label": "Trigger point palpation reproduced migraine symptoms",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      }
    ]
  },
  {
    "title": "Sternocleidomastoid (SCM) · Right",
    "questions": [
      {
        "id": "scm_right_present",
        "label": "Trigger point present",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "scm_right_type",
        "label": "Type of trigger point",
        "type": "choice",
        "options": [
          "latent",
          "active"
        ]
      },
      {
        "id": "scm_right_count",
        "label": "No of trigger points",
        "type": "number",
        "minimum": 0,
        "integer": true
      },
      {
        "id": "scm_right_ppt",
        "label": "Average Pain pressure threshold (kg)",
        "type": "number",
        "minimum": 0
      },
      {
        "id": "scm_right_referred",
        "label": "Any Referred pain",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "scm_right_migraine",
        "label": "Trigger point palpation reproduced migraine symptoms",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      }
    ]
  },
  {
    "title": "Splenius Capitis · Left",
    "questions": [
      {
        "id": "sp_left_present",
        "label": "Trigger point present",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "sp_left_type",
        "label": "Type of trigger point",
        "type": "choice",
        "options": [
          "latent",
          "active"
        ]
      },
      {
        "id": "sp_left_count",
        "label": "No of trigger points",
        "type": "number",
        "minimum": 0,
        "integer": true
      },
      {
        "id": "sp_left_ppt",
        "label": "Average Pain pressure threshold (kg)",
        "type": "number",
        "minimum": 0
      },
      {
        "id": "sp_left_referred",
        "label": "Any Referred pain",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "sp_left_migraine",
        "label": "Trigger point palpation reproduced migraine symptoms",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      }
    ]
  },
  {
    "title": "Splenius Capitis · Right",
    "questions": [
      {
        "id": "sp_right_present",
        "label": "Trigger point present",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "sp_right_type",
        "label": "Type of trigger point",
        "type": "choice",
        "options": [
          "latent",
          "active"
        ]
      },
      {
        "id": "sp_right_count",
        "label": "No of trigger points",
        "type": "number",
        "minimum": 0,
        "integer": true
      },
      {
        "id": "sp_right_ppt",
        "label": "Average Pain pressure threshold (kg)",
        "type": "number",
        "minimum": 0
      },
      {
        "id": "sp_right_referred",
        "label": "Any Referred pain",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "sp_right_migraine",
        "label": "Trigger point palpation reproduced migraine symptoms",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      }
    ]
  },
  {
    "title": "Levator Scapulae · Left",
    "questions": [
      {
        "id": "ls_left_present",
        "label": "Trigger point present",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "ls_left_type",
        "label": "Type of trigger point",
        "type": "choice",
        "options": [
          "latent",
          "active"
        ]
      },
      {
        "id": "ls_left_count",
        "label": "No of trigger points",
        "type": "number",
        "minimum": 0,
        "integer": true
      },
      {
        "id": "ls_left_ppt",
        "label": "Average Pain pressure threshold (kg)",
        "type": "number",
        "minimum": 0
      },
      {
        "id": "ls_left_referred",
        "label": "Any Referred pain",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "ls_left_migraine",
        "label": "Trigger point palpation reproduced migraine symptoms",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      }
    ]
  },
  {
    "title": "Levator Scapulae · Right",
    "questions": [
      {
        "id": "ls_right_present",
        "label": "Trigger point present",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "ls_right_type",
        "label": "Type of trigger point",
        "type": "choice",
        "options": [
          "latent",
          "active"
        ]
      },
      {
        "id": "ls_right_count",
        "label": "No of trigger points",
        "type": "number",
        "minimum": 0,
        "integer": true
      },
      {
        "id": "ls_right_ppt",
        "label": "Average Pain pressure threshold (kg)",
        "type": "number",
        "minimum": 0
      },
      {
        "id": "ls_right_referred",
        "label": "Any Referred pain",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "ls_right_migraine",
        "label": "Trigger point palpation reproduced migraine symptoms",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      }
    ]
  },
  {
    "title": "Suboccipitalis · Left",
    "questions": [
      {
        "id": "sub_left_present",
        "label": "Trigger point present",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "sub_left_type",
        "label": "Type of trigger point",
        "type": "choice",
        "options": [
          "latent",
          "active"
        ]
      },
      {
        "id": "sub_left_count",
        "label": "No of trigger points",
        "type": "number",
        "minimum": 0,
        "integer": true
      },
      {
        "id": "sub_left_ppt",
        "label": "Average Pain pressure threshold (kg)",
        "type": "number",
        "minimum": 0
      },
      {
        "id": "sub_left_referred",
        "label": "Any Referred pain",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "sub_left_migraine",
        "label": "Trigger point palpation reproduced migraine symptoms",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      }
    ]
  },
  {
    "title": "Suboccipitalis · Right",
    "questions": [
      {
        "id": "sub_right_present",
        "label": "Trigger point present",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "sub_right_type",
        "label": "Type of trigger point",
        "type": "choice",
        "options": [
          "latent",
          "active"
        ]
      },
      {
        "id": "sub_right_count",
        "label": "No of trigger points",
        "type": "number",
        "minimum": 0,
        "integer": true
      },
      {
        "id": "sub_right_ppt",
        "label": "Average Pain pressure threshold (kg)",
        "type": "number",
        "minimum": 0
      },
      {
        "id": "sub_right_referred",
        "label": "Any Referred pain",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "sub_right_migraine",
        "label": "Trigger point palpation reproduced migraine symptoms",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      }
    ]
  },
  {
    "title": "Semispinalis Capitis · Left",
    "questions": [
      {
        "id": "sem_left_present",
        "label": "Trigger point present",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "sem_left_type",
        "label": "Type of trigger point",
        "type": "choice",
        "options": [
          "latent",
          "active"
        ]
      },
      {
        "id": "sem_left_count",
        "label": "No of trigger points",
        "type": "number",
        "minimum": 0,
        "integer": true
      },
      {
        "id": "sem_left_ppt",
        "label": "Average Pain pressure threshold (kg)",
        "type": "number",
        "minimum": 0
      },
      {
        "id": "sem_left_referred",
        "label": "Any Referred pain",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "sem_left_migraine",
        "label": "Trigger point palpation reproduced migraine symptoms",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      }
    ]
  },
  {
    "title": "Semispinalis Capitis · Right",
    "questions": [
      {
        "id": "sem_right_present",
        "label": "Trigger point present",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "sem_right_type",
        "label": "Type of trigger point",
        "type": "choice",
        "options": [
          "latent",
          "active"
        ]
      },
      {
        "id": "sem_right_count",
        "label": "No of trigger points",
        "type": "number",
        "minimum": 0,
        "integer": true
      },
      {
        "id": "sem_right_ppt",
        "label": "Average Pain pressure threshold (kg)",
        "type": "number",
        "minimum": 0
      },
      {
        "id": "sem_right_referred",
        "label": "Any Referred pain",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "sem_right_migraine",
        "label": "Trigger point palpation reproduced migraine symptoms",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      }
    ]
  },
  {
    "title": "Scalenes · Left",
    "questions": [
      {
        "id": "sc_left_present",
        "label": "Trigger point present",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "sc_left_type",
        "label": "Type of trigger point",
        "type": "choice",
        "options": [
          "latent",
          "active"
        ]
      },
      {
        "id": "sc_left_count",
        "label": "No of trigger points",
        "type": "number",
        "minimum": 0,
        "integer": true
      },
      {
        "id": "sc_left_ppt",
        "label": "Average Pain pressure threshold (kg)",
        "type": "number",
        "minimum": 0
      },
      {
        "id": "sc_left_referred",
        "label": "Any Referred pain",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "sc_left_migraine",
        "label": "Trigger point palpation reproduced migraine symptoms",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      }
    ]
  },
  {
    "title": "Scalenes · Right",
    "questions": [
      {
        "id": "sc_right_present",
        "label": "Trigger point present",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "sc_right_type",
        "label": "Type of trigger point",
        "type": "choice",
        "options": [
          "latent",
          "active"
        ]
      },
      {
        "id": "sc_right_count",
        "label": "No of trigger points",
        "type": "number",
        "minimum": 0,
        "integer": true
      },
      {
        "id": "sc_right_ppt",
        "label": "Average Pain pressure threshold (kg)",
        "type": "number",
        "minimum": 0
      },
      {
        "id": "sc_right_referred",
        "label": "Any Referred pain",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "id": "sc_right_migraine",
        "label": "Trigger point palpation reproduced migraine symptoms",
        "type": "choice",
        "options": [
          "Yes",
          "No"
        ]
      }
    ]
  }
]
$definition$, true);

commit;
