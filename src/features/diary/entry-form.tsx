'use client';

import { Alert, Button, Checkbox, Fieldset, Group, NativeSelect, Stack, Text, Textarea, TextInput } from '@mantine/core';
import { startTransition, useActionState, useRef, useState } from 'react';
import { saveDiary } from './actions';
import { diarySymptoms, diaryTimeMaximum, diaryTriggers, indiaDate, maxEpisodes, maxMedications } from './model';

const yesNo = [{ value: '', label: 'Choose…' }, { value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }];

function MedicationFields({ prefix, number, remove }: { prefix: string; number: number; remove?: () => void }) {
  const [relief, setRelief] = useState('');
  return (
    <Fieldset legend={`Medication ${number}`}>
      <Stack>
        <TextInput name={`${prefix}-name`} label="Medication name" maxLength={160} required />
        <TextInput name={`${prefix}-dosage`} label="Dosage taken" maxLength={120} required />
        <NativeSelect name={`${prefix}-relief`} label="Did it provide relief?" data={yesNo}
          value={relief} onChange={event => setRelief(event.currentTarget.value)} />
        {relief === 'yes' && <TextInput name={`${prefix}-hours`} label="Hours until pain relief"
          type="number" min={0} max={166666} step="any" />}
        {remove && <Button type="button" variant="subtle" onClick={remove}>Remove medication</Button>}
      </Stack>
    </Fieldset>
  );
}

function SourceChoices({ prefix, field, label, options }: {
  prefix: string; field: string; label: string; options: readonly string[];
}) {
  return (
    <Fieldset legend={label}>
      <Stack gap="xs">
        <Text size="sm">Optional. Select all that apply.</Text>
        {options.map(option => <Checkbox key={option} name={`${prefix}-${field}-choice`} value={option} label={option} />)}
        <Textarea name={`${prefix}-${field}`} label="Other" description="Enter one item per line." />
      </Stack>
    </Fieldset>
  );
}

function EpisodeFields({ id, number, date, today, now, remove }: {
  id: number; number: number; date: string; today: string; now: Date; remove?: () => void;
}) {
  const [taken, setTaken] = useState('');
  const [endDate, setEndDate] = useState('');
  const endMax = diaryTimeMaximum(endDate || date, now);
  const [medications, setMedications] = useState([1]);
  const nextMedication = useRef(2);
  const prefix = `episode-${id}`;

  return (
    <Fieldset legend={`Headache ${number}`}>
      <Stack>
        <input type="hidden" name="episode" value={id} />
        <TextInput type="time" name={`${prefix}-start`} label="Start time (IST)" max={diaryTimeMaximum(date, now)} required />
        <TextInput type="date" name={`${prefix}-end-date`} label="End date (if different)"
          description="Only change this if the headache ended on a different date." min={date} max={today}
          value={endDate} onChange={event => setEndDate(event.currentTarget.value)} />
        <TextInput type="time" name={`${prefix}-end`} label="End time (IST)" max={endMax}
          description={endMax ? "For today, enter a time no later than the current IST time." : undefined} required />
        <NativeSelect name={`${prefix}-intensity`} label="Pain intensity (NPRS, 0–10)" description="0 = No pain, 10 = Worst pain" required
          data={[{ value: '', label: 'Choose…' }, ...Array.from({ length: 11 }, (_, value) => `${value}`)]} />
        <NativeSelect name={`${prefix}-medication`} label="Medication taken" styles={{ label: { fontWeight: 700 } }} data={yesNo}
          value={taken} onChange={event => setTaken(event.currentTarget.value)} required />
        {taken === 'yes' && (
          <Stack>
            {medications.map((medId, index) => (
              <div key={medId}>
                <input type="hidden" name={`${prefix}-medications`} value={medId} />
                <MedicationFields prefix={`${prefix}-med-${medId}`} number={index + 1}
                  remove={medications.length > 1 ? () => setMedications(medications.filter(item => item !== medId)) : undefined} />
              </div>
            ))}
            <Button type="button" variant="outline" disabled={medications.length >= maxMedications}
              onClick={() => setMedications([...medications, nextMedication.current++])}>Add another medication</Button>
          </Stack>
        )}
        <SourceChoices prefix={prefix} field="triggers" label="Possible triggers" options={diaryTriggers} />
        <SourceChoices prefix={prefix} field="symptoms" label="Associated symptoms" options={diarySymptoms} />
        {remove && <Button type="button" variant="subtle" onClick={remove}>Remove headache</Button>}
      </Stack>
    </Fieldset>
  );
}

export function DiaryEntryForm({ initialTime, requestId, canSave }: { initialTime: string; requestId: string; canSave: boolean }) {
  const [now, setNow] = useState(() => new Date(initialTime));
  const [date, setDate] = useState(() => indiaDate(new Date(initialTime)));
  const today = indiaDate(now);
  const refreshClock = () => setNow(new Date());
  const [episodes, setEpisodes] = useState([1]);
  const nextEpisode = useRef(2);
  const [error, dispatch, pending] = useActionState<string | null, FormData>(saveDiary, null);

  return (
    <form method="post" onFocus={refreshClock} onChange={refreshClock} onSubmit={event => {
      event.preventDefault();
      if (!canSave || pending) return;
      const input = new FormData(event.currentTarget);
      startTransition(() => dispatch(input));
    }}>
      <Stack>
        <input type="hidden" name="requestId" value={requestId} />
        <TextInput type="date" name="headache-date" label="Headache date (IST)" value={date} max={today} onChange={event => setDate(event.currentTarget.value)} required />
        {episodes.map((id, index) => <EpisodeFields key={id} id={id} number={index + 1} date={date} today={today} now={now}
          remove={episodes.length > 1 ? () => setEpisodes(episodes.filter(item => item !== id)) : undefined} />)}
        {error && <Alert color="red" role="alert">{error}</Alert>}
        <Group>
          <Button type="button" variant="outline" disabled={pending || episodes.length >= maxEpisodes}
            onClick={() => setEpisodes([...episodes, nextEpisode.current++])}>Add another headache</Button>
          {canSave && <Button type="submit" loading={pending}>Save headaches</Button>}
        </Group>
        {!canSave && (
          <Alert>
            <Stack gap="xs">
              <Text size="sm">You can try the form now. Complete consent before entering anything you want to save.</Text>
              <Button component="a" href="/patient/consent" variant="outline" w="fit-content">Open consent to enable saving</Button>
            </Stack>
          </Alert>
        )}
      </Stack>
    </form>
  );
}
