import { Accordion, AccordionControl, AccordionItem, AccordionPanel, Alert, Button, Group, Paper, SimpleGrid, Stack, Text, TextInput, Title } from '@mantine/core';
import { DiaryHistory } from '@/features/diary/history';
import { indiaDate, parseIndiaDateTime, summarizeEpisodes } from '@/features/diary/model';
import { loadEpisodes, type SignedInClient } from '@/features/diary/queries';
import { QuestionnaireForm, ResearchDateForm } from './record-forms';
import { loadResearchRecords, timepoints } from './records';

export async function ParticipantResearch({ supabase, id, active, filters }: {
  supabase: SignedInClient; id: string; active: boolean; filters: { from?: string; to?: string };
}) {
  const valid = (!filters.from || parseIndiaDateTime(filters.from, '00:00')) &&
    (!filters.to || parseIndiaDateTime(filters.to, '00:00')) &&
    (!filters.from || !filters.to || filters.from <= filters.to);
  const [episodes, research] = await Promise.all([
    valid ? loadEpisodes(supabase, { participantIds: [id], ...filters }) : Promise.resolve(null),
    loadResearchRecords(supabase, id),
  ]);
  const summary = episodes && summarizeEpisodes(episodes);
  const today = indiaDate();
  return (
    <Stack gap="lg">
      <Title order={2}>Headache diary</Title>
      <form method="get">
        <Group align="end">
          <TextInput type="date" name="from" label="From headache date" defaultValue={filters.from} />
          <TextInput type="date" name="to" label="To headache date" defaultValue={filters.to} />
          <Button type="submit" variant="outline">Filter</Button>
        </Group>
      </form>
      {!valid ? <Alert color="red">Enter a valid date range.</Alert> : summary && episodes ? (
        <>
          <SimpleGrid cols={{ base: 2, sm: 4 }}>
            {[
              ['Episodes', summary.episodes], ['Recorded headache days', summary.days],
              ['Mean NPRS', summary.meanIntensity?.toFixed(2) ?? '—'],
              ['Mean duration (hours)', summary.meanHours?.toFixed(2) ?? '—'],
            ].map(([label, value]) => (
              <Paper withBorder p="sm" key={label}><Text size="sm">{label}</Text><Text fw={700}>{value}</Text></Paper>
            ))}
          </SimpleGrid>
          <Text size="sm">Descriptive summary of recorded episodes. Cross-midnight episodes count by start date. Dates without an entry remain unknown.</Text>
          <Text><Text component="strong" inherit fw={700}>Reported triggers: </Text>{summary.triggers.map(item => `${item.label} (${item.occurrences})`).join(', ') || 'Unreported'}</Text>
          <Text><Text component="strong" inherit fw={700}>Reported symptoms: </Text>{summary.symptoms.map(item => `${item.label} (${item.occurrences})`).join(', ') || 'Unreported'}</Text>
          <DiaryHistory episodes={episodes} />
        </>
      ) : <Alert color="red">Could not load headache records.</Alert>}
      <Title order={2}>Assessments and treatment</Title>
      {!research ? <Alert color="red">Could not load research records. Confirm the latest migrations are applied.</Alert> : (
        <>
          {!research.definitions.length && <Alert>No questionnaire versions have been published.</Alert>}
          <Accordion multiple>
            {Object.entries(timepoints).map(([timepoint, label]) => {
              const assessment = research.assessments.find(record => record.timepoint === timepoint);
              return (
                <AccordionItem key={timepoint} value={timepoint}>
                  <AccordionControl>{label}{assessment && ` · ${assessment.assessed_on}`}</AccordionControl>
                  <AccordionPanel>
                    <Stack>
                      {active && <ResearchDateForm participantId={id} kind="assessment" period={timepoint}
                        label="Actual assessment date" date={assessment?.assessed_on} today={today} />}
                      {!assessment && <Text size="sm">Record a date before collecting questionnaire responses.</Text>}
                      {assessment && research.definitions
                        .filter(version => version.instrument !== 'physiotherapy-satisfaction' || timepoint === 'week_6')
                        .filter(version => !['assessment-performa', 'initial-trigger-points'].includes(version.instrument) || timepoint === 'baseline')
                        .map(definition => {
                          const response = research.responses.find(item => item.assessment_id === assessment.id && item.version_id === definition.id);
                          if (!active && !response) return null;
                          return (
                            <details key={definition.id}>
                              <summary>{definition.instrument} · {definition.version}</summary>
                              {active ? <QuestionnaireForm assessmentId={assessment.id} definition={definition} response={response} /> :
                                <Text size="sm" style={{ whiteSpace: 'pre-wrap' }}>{JSON.stringify(response?.raw_answers, null, 2)}</Text>}
                            </details>
                          );
                        })}
                    </Stack>
                  </AccordionPanel>
                </AccordionItem>
              );
            })}
            <AccordionItem value="treatment">
              <AccordionControl>Six-week treatment tracking</AccordionControl>
              <AccordionPanel>
                <Stack>
                  <Text size="sm">Week-level dates. Session details and attendance definitions are awaiting confirmation.</Text>
                  {Array.from({ length: 6 }, (_, index) => index + 1).map(week => {
                    const date = research.treatments.find(record => record.week === week)?.recorded_on;
                    return active ? <ResearchDateForm key={week} participantId={id} kind="treatment" period={String(week)}
                      label={`Week ${week} date`} date={date} today={today} /> :
                      <Text key={week}>Week {week}: {date ?? 'Unrecorded'}</Text>;
                  })}
                </Stack>
              </AccordionPanel>
            </AccordionItem>
          </Accordion>
        </>
      )}
    </Stack>
  );
}
