begin;

create table public.headache_episodes (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.participants (id),
  batch_id uuid not null,
  batch_position integer not null check (batch_position between 1 and 12),
  headache_date date generated always as ((started_at at time zone 'Asia/Kolkata')::date) stored,
  started_at timestamptz not null,
  ended_at timestamptz not null check (ended_at > started_at),
  intensity smallint not null check (intensity between 0 and 10),
  medication_taken boolean not null,
  triggers text[] not null default '{}',
  symptoms text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (participant_id, batch_id, batch_position)
);
create index headache_episode_participant_date on public.headache_episodes (participant_id, headache_date desc, started_at desc);

create table public.headache_medications (
  id uuid primary key default gen_random_uuid(),
  episode_id uuid not null references public.headache_episodes (id),
  position integer not null check (position between 1 and 10),
  name text not null check (char_length(btrim(name)) between 1 and 160),
  dosage text not null check (char_length(btrim(dosage)) between 1 and 120),
  relief boolean,
  minutes_to_relief integer check (minutes_to_relief is null or (minutes_to_relief >= 0 and relief is true)),
  unique (episode_id, position)
);

alter table public.headache_episodes enable row level security;
alter table public.headache_medications enable row level security;
revoke all on table public.headache_episodes, public.headache_medications from public, anon, authenticated;
grant select on table public.headache_episodes, public.headache_medications to authenticated;

-- The parent RLS already requires an active owner or the assigned researcher.
create policy headache_episodes_select on public.headache_episodes for select to authenticated using (
  exists (select 1 from public.participants p where p.id = participant_id)
);
create policy headache_medications_select on public.headache_medications for select to authenticated using (
  exists (select 1 from public.headache_episodes e where e.id = episode_id)
);

create function public.save_my_headache_batch(request_id uuid, entries jsonb)
returns table (episode_count integer, overlapping boolean)
language plpgsql security definer set search_path = ''
as $$
declare
  enrollment_id uuid;
  entry jsonb;
  medication jsonb;
  episode_id uuid;
  previous_count integer;
  episode_position integer := 0;
  medication_position integer;
  starts timestamptz;
  ends timestamptz;
begin
  select p.id into enrollment_id from public.participants p
  join public.profiles pr on pr.id = p.patient_profile_id and pr.role = 'patient'
  where p.patient_profile_id = (select auth.uid()) and p.status = 'active'
  for update of p;
  if not found then raise exception using errcode = '42501', message = 'Active enrollment required'; end if;

  if request_id is null or jsonb_typeof(entries) is distinct from 'array' then
    raise exception using errcode = '22023', message = 'Invalid episode batch';
  end if;
  if jsonb_array_length(entries) not between 1 and 12 then
    raise exception using errcode = '22023', message = 'Invalid episode count';
  end if;

  select count(*)::integer into previous_count from public.headache_episodes
  where participant_id = enrollment_id and batch_id = request_id;

  if previous_count = 0 then
    for entry in select value from jsonb_array_elements(entries) loop
      episode_position := episode_position + 1;
      starts := (entry ->> 'startedAt')::timestamptz;
      ends := (entry ->> 'endedAt')::timestamptz;
      if starts is null or ends is null or ends <= starts or ends > statement_timestamp()
        or not isfinite(starts) or not isfinite(ends)
        or jsonb_typeof(entry -> 'medicationTaken') is distinct from 'boolean'
        or jsonb_typeof(entry -> 'medications') is distinct from 'array'
        or jsonb_typeof(entry -> 'triggers') is distinct from 'array'
        or jsonb_typeof(entry -> 'symptoms') is distinct from 'array'
      then raise exception using errcode = '22023', message = 'Invalid episode fields'; end if;

      if jsonb_array_length(entry -> 'triggers') > 20 or jsonb_array_length(entry -> 'symptoms') > 20
        or exists (
          select 1 from jsonb_array_elements((entry -> 'triggers') || (entry -> 'symptoms')) as item(value)
          where jsonb_typeof(item.value) <> 'string' or char_length(item.value #>> '{}') not between 1 and 120
        ) or (
          (entry ->> 'medicationTaken')::boolean and jsonb_array_length(entry -> 'medications') not between 1 and 10
        ) or (
          not (entry ->> 'medicationTaken')::boolean and jsonb_array_length(entry -> 'medications') <> 0
        ) then raise exception using errcode = '22023', message = 'Invalid episode detail'; end if;

      insert into public.headache_episodes (participant_id, batch_id, batch_position, started_at,
        ended_at, intensity, medication_taken, triggers, symptoms)
      values (enrollment_id, request_id, episode_position, starts, ends,
        (entry ->> 'intensity')::smallint, (entry ->> 'medicationTaken')::boolean,
        array(select jsonb_array_elements_text(entry -> 'triggers')),
        array(select jsonb_array_elements_text(entry -> 'symptoms')))
      returning id into episode_id;

      medication_position := 0;
      for medication in select value from jsonb_array_elements(entry -> 'medications') loop
        medication_position := medication_position + 1;
        insert into public.headache_medications (episode_id, position, name, dosage, relief, minutes_to_relief)
        values (episode_id, medication_position, medication ->> 'name', medication ->> 'dosage',
          (medication ->> 'relief')::boolean, (medication ->> 'minutesToRelief')::integer);
      end loop;
    end loop;
  end if;

  return query select greatest(previous_count, episode_position), exists (
    select 1 from public.headache_episodes a
    join public.headache_episodes b on b.participant_id = a.participant_id and b.id <> a.id
      and a.started_at < b.ended_at and b.started_at < a.ended_at
    where a.participant_id = enrollment_id and a.batch_id = request_id
  );
end;
$$;
revoke all on function public.save_my_headache_batch(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.save_my_headache_batch(uuid, jsonb) to authenticated;

commit;
