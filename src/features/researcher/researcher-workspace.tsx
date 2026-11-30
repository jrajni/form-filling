import { Alert, Badge, Button, Group, Paper, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';
import type { loadResearcherParticipants } from './participants';

type Dashboard = Awaited<ReturnType<typeof loadResearcherParticipants>>;

export function ResearcherWorkspace({ dashboard, page, children }: { dashboard: Dashboard; page: number; children: ReactNode }) {
  return (
    <Stack gap="lg">
      <Title order={1}>Researcher dashboard</Title>
      {dashboard ? (
        <>
          <SimpleGrid cols={{ base: 2, sm: 4 }}>
            {Object.entries(dashboard.counts).map(([label, count]) => (
              <Paper withBorder p="md" key={label}>
                <Text tt="capitalize" size="sm">{label}</Text>
                <Text fw={700} size="xl">{count}</Text>
              </Paper>
            ))}
          </SimpleGrid>
          {children}
          <Stack gap="sm">
            <Title order={2} size="h3">Assigned participants</Title>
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
                  <Badge color={{ active: 'teal', pending: 'yellow', withdrawn: 'gray' }[participant.status]}>
                    {participant.status}
                  </Badge>
                </Group>
              </Paper>
            ))}
            {dashboard.pages > 1 && (
              <Group justify="space-between">
                {page > 1 && <Button component="a" href={`?page=${page - 1}`} variant="outline">Previous</Button>}
                <Text size="sm">Page {page} of {dashboard.pages}</Text>
                {page < dashboard.pages && <Button component="a" href={`?page=${page + 1}`} variant="outline">Next</Button>}
              </Group>
            )}
          </Stack>
        </>
      ) : (
        <Alert color="red" title="Could not load participants" role="alert">
          <Stack align="start">
            <Text size="sm">Retry the dashboard. In development, confirm the latest migration has been applied.</Text>
            <Button component="a" href="/researcher" size="xs" variant="outline">Retry</Button>
          </Stack>
        </Alert>
      )}
    </Stack>
  );
}
