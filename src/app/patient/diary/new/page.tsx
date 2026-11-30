import { randomUUID } from 'node:crypto';
import { Button, Stack, Title } from '@mantine/core';
import { requireWorkspace } from '@/features/auth/access';
import { DiaryEntryForm } from '@/features/diary/entry-form';

export default async function NewHeadachePage() {
  await requireWorkspace('/patient');
  return (
    <Stack>
      <Button component="a" href="/patient/diary" variant="outline" w="fit-content">Back to diary</Button>
      <Title order={1}>Add headache</Title>
      <DiaryEntryForm initialTime={new Date().toISOString()} requestId={randomUUID()} />
    </Stack>
  );
}
