import { Alert, Badge, Button, Group, Paper, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';
import { onboardingStages } from './onboarding-stage';
import type { loadResearcherParticipants } from './participants';
import { ResearcherTabs } from './researcher-tabs';

type Dashboard = Awaited<ReturnType<typeof loadResearcherParticipants>>;

function LoadError({ href }: { href: string }) {
  return (
    <Alert color="red" title="Could not load participants" role="alert">
      <Stack align="start">
        <Text size="sm">Refresh to try again. In development, confirm the latest migration has been applied.</Text>
        <Button component="a" href={href} size="xs" variant="outline">Retry</Button>
      </Stack>
    </Alert>
  );
}

export function ResearcherWorkspace({ dashboard, page, children }: {
  dashboard: Dashboard; page: number; children: ReactNode;
}) {
  const participantPage = (number: number) => `/researcher?tab=participants&page=${number}`;

  return (
    <Stack gap="lg">
      <Title order={1}>Researcher workspace</Title>
      <ResearcherTabs
        dashboard={dashboard ? (
          <SimpleGrid cols={{ base: 2, sm: 4 }}>
            {dashboard.counts.map(({ label, count }) => (
              <Paper withBorder p="md" key={label}>
                <Text size="sm">{label}</Text>
                <Text fw={700} size="xl">{count}</Text>
              </Paper>
            ))}
          </SimpleGrid>
        ) : <LoadError href="/researcher" />}
        addPatient={children}
        participants={dashboard ? (
          <Stack gap="sm">
            <Group justify="space-between">
              <Title order={2} size="h3">Assigned participants</Title>
              <Group>
                <Button component="a" href={participantPage(page)} variant="outline">Refresh</Button>
                <Button component="a" href="/researcher/export">Export Excel</Button>
              </Group>
            </Group>
            {dashboard.participants.length === 0 && <Text c="dimmed">No participants assigned yet.</Text>}
            {dashboard.participants.map(participant => (
              <Paper key={participant.id} withBorder p="md">
                <Group justify="space-between" wrap="wrap">
                  <div>
                    <Text fw={600}>{participant.full_name || participant.subject_number}</Text>
                    <Text size="sm" c="dimmed">
                      {participant.full_name && `${participant.subject_number} · `}Enrolled {participant.enrollment_date}
                    </Text>
                  </div>
                  <Group>
                    <Badge color={onboardingStages[participant.onboarding_stage].color}>
                      {onboardingStages[participant.onboarding_stage].label}
                    </Badge>
                    <Button component="a" href={`/researcher/participants/${participant.id}`} size="xs" variant="outline">
                      Review
                    </Button>
                  </Group>
                </Group>
              </Paper>
            ))}
            {dashboard.pages > 1 && (
              <Group justify="space-between">
                {page > 1 && <Button component="a" href={participantPage(page - 1)} variant="outline">Previous</Button>}
                <Text size="sm">Page {page} of {dashboard.pages}</Text>
                {page < dashboard.pages && <Button component="a" href={participantPage(page + 1)} variant="outline">Next</Button>}
              </Group>
            )}
          </Stack>
        ) : <LoadError href={participantPage(page)} />}
      />
    </Stack>
  );
}
