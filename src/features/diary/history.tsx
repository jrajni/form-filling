import { Accordion, AccordionControl, AccordionItem, AccordionPanel, List, ListItem, Paper, Stack, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';
import { displayIndiaTime, durationMinutes, overlappingEpisodeIds, type EpisodeRecord } from './model';

function DiaryDetail({ label, children }: { label: string; children: ReactNode }) {
  return <Text size="sm"><Text component="strong" inherit fw={700}>{label}: </Text>{children}</Text>;
}

export function DiaryHistory({ episodes }: { episodes: EpisodeRecord[] }) {
  if (!episodes.length) return <Text c="dimmed">No headache episodes recorded.</Text>;
  const overlaps = overlappingEpisodeIds(episodes);
  const byDate = new Map<string, EpisodeRecord[]>();
  for (const episode of episodes) {
    const day = byDate.get(episode.headache_date) ?? [];
    day.push(episode);
    byDate.set(episode.headache_date, day);
  }

  return (
    <Stack>
      {Array.from(byDate, ([date, day]) => (
        <section key={date}>
          <Title order={3} size="h4">{date}</Title>
          <Accordion multiple variant="separated">
            {day.map(episode => (
              <AccordionItem key={episode.id} value={episode.id}>
                <AccordionControl fw={600}>{displayIndiaTime(episode.started_at)} · NPRS {episode.intensity}{overlaps.has(episode.id) ? ' · Overlapping time' : ''}</AccordionControl>
                <AccordionPanel>
                  <Stack gap="md">
                    <Stack gap={4}>
                      <DiaryDetail label="Ended">{displayIndiaTime(episode.ended_at)} IST</DiaryDetail>
                      <DiaryDetail label="Duration">{durationMinutes(episode)} minutes</DiaryDetail>
                    </Stack>
                    <Paper withBorder radius="sm" p="sm">
                      <Stack gap="xs">
                        <DiaryDetail label="Medication taken">{episode.medication_taken ? 'Yes' : 'No'}</DiaryDetail>
                        {episode.headache_medications.length > 0 && (
                          <List spacing="sm">
                            {episode.headache_medications.toSorted((a, b) => a.position - b.position).map(medication => (
                              <ListItem key={medication.position}>
                                <Text fw={700} size="sm">{medication.name}</Text>
                                <DiaryDetail label="Dosage">{medication.dosage}</DiaryDetail>
                                <DiaryDetail label="Relief reported">
                                  {medication.relief === null ? 'Unreported' : medication.relief ? 'Yes' : 'No'}
                                </DiaryDetail>
                                {medication.minutes_to_relief !== null && (
                                  <DiaryDetail label="Time to relief">{medication.minutes_to_relief} minutes</DiaryDetail>
                                )}
                              </ListItem>
                            ))}
                          </List>
                        )}
                      </Stack>
                    </Paper>
                    <Stack gap={4}>
                      <DiaryDetail label="Possible triggers">{episode.triggers.join(', ') || 'Unreported'}</DiaryDetail>
                      <DiaryDetail label="Associated symptoms">{episode.symptoms.join(', ') || 'Unreported'}</DiaryDetail>
                    </Stack>
                    <Text size="xs" c="dimmed" style={{ overflowWrap: 'anywhere' }}>Episode ID: {episode.id}</Text>
                  </Stack>
                </AccordionPanel>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      ))}
    </Stack>
  );
}
