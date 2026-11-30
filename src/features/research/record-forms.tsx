'use client';

import { Badge, Button, Checkbox, Fieldset, Group, NativeSelect, Stack, Text, TextInput } from '@mantine/core';
import { startTransition, useActionState } from 'react';
import { saveQuestionnaire, saveResearchDate } from './actions';
import type { InstrumentVersion, Response } from './records';

export function ResearchDateForm({ participantId, kind, period, label, date, today }: {
  participantId: string; kind: 'assessment' | 'treatment'; period: string; label: string; date?: string; today: string;
}) {
  const [message, dispatch, pending] = useActionState<string | null, FormData>(saveResearchDate, null);
  return (
    <form method="post" onSubmit={event => {
      event.preventDefault();
      const input = new FormData(event.currentTarget);
      startTransition(() => dispatch(input));
    }}>
      <Stack gap="xs">
        <input type="hidden" name="participantId" value={participantId} />
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="period" value={period} />
        <Group align="end">
          <TextInput type="date" name="actualDate" label={label} defaultValue={date} max={today} required />
          <Button type="submit" size="sm" variant="outline" loading={pending}>Save date</Button>
        </Group>
        {message && <Text size="sm" role="status">{message}</Text>}
      </Stack>
    </form>
  );
}

export function QuestionnaireForm({ assessmentId, definition, response }: {
  assessmentId: string; definition: InstrumentVersion; response?: Response;
}) {
  const [message, dispatch, pending] = useActionState<string | null, FormData>(saveQuestionnaire, null);
  return (
    <form method="post" onSubmit={event => {
      event.preventDefault();
      const input = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
      startTransition(() => dispatch(input));
    }}>
      <Stack>
        <input type="hidden" name="assessmentId" value={assessmentId} />
        <input type="hidden" name="versionId" value={definition.id} />
        <Text size="sm">{definition.source_reference} · Version {definition.version}</Text>
        {response && <Badge w="fit-content">{response.status}</Badge>}
        {definition.sections.map(section => (
          <Fieldset key={section.title} legend={section.title}>
            <Stack>
              {section.questions.map(question => {
                if (question.type === 'multiple') {
                  const saved = response?.raw_answers[question.id];
                  return (
                    <Fieldset key={question.id} legend={question.label}>
                      <Stack gap="xs">
                        {question.options?.map(option => (
                          <Checkbox key={option} name={`answer-${question.id}`} value={option} label={option}
                            defaultChecked={Array.isArray(saved) && saved.includes(option)} />
                        ))}
                      </Stack>
                    </Fieldset>
                  );
                }
                const common = {
                  name: `answer-${question.id}`, label: question.label, required: question.required,
                  defaultValue: String(response?.raw_answers[question.id] ?? ''),
                };
                return question.type === 'choice'
                  ? <NativeSelect key={question.id} {...common}
                    data={[{ value: '', label: 'Choose…' }, ...(question.options ?? [])]} />
                  : <TextInput key={question.id} {...common}
                    type={question.type === 'number' ? 'number' : 'text'} step={question.integer ? 1 : "any"} min={question.minimum} max={question.maximum} maxLength={2000} />;
              })}
            </Stack>
          </Fieldset>
        ))}
        <Group>
          <Button type="submit" name="completion" value="draft" variant="outline" formNoValidate disabled={pending}>Save draft</Button>
          <Button type="submit" name="completion" value="completed" loading={pending}>Save completed responses</Button>
        </Group>
        {message && <Text role="status">{message}</Text>}
      </Stack>
    </form>
  );
}
