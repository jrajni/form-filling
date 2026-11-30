import { Alert, Button, Group, Stack, Title } from '@mantine/core';
import { requireWorkspace } from '@/features/auth/access';
import { DiaryHistory } from '@/features/diary/history';
import { loadEpisodes } from '@/features/diary/queries';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function PatientDiaryPage({ searchParams }: {
  searchParams: Promise<{ saved?: string; overlap?: string }>;
}) {
  await requireWorkspace('/patient');
  const { saved, overlap } = await searchParams;
  const episodes = await loadEpisodes(await createSupabaseServerClient());
  const count = Number(saved);
  return (
    <Stack>
      <Group justify="space-between">
        <Title order={1}>Headache diary</Title>
        <Button component="a" href="/patient/diary/new">Add headache</Button>
      </Group>
      {Number.isInteger(count) && count > 0 && count <= 12 && (
        <Alert color="teal">{count} {count === 1 ? 'episode' : 'episodes'} saved.</Alert>
      )}
      {overlap === '1' && <Alert color="yellow">Some episode times overlap. Review the saved entries.</Alert>}
      {episodes === null ? <Alert color="red">Could not load the diary. Refresh to try again.</Alert> : <DiaryHistory episodes={episodes} />}
    </Stack>
  );
}
