import { randomUUID } from 'node:crypto';
import { Button, Stack, Title } from '@mantine/core';
import { redirect } from 'next/navigation';
import { getWorkspace } from '@/features/auth/access';
import { DiaryEntryForm } from '@/features/diary/entry-form';

export default async function NewHeadachePage() {
  const workspace = await getWorkspace();
  if (!workspace) redirect('/login');
  if (workspace === '/researcher') redirect('/researcher');
  const canSave = workspace === '/patient';
  return (
    <Stack>
      {canSave && <Button component="a" href="/patient/diary" variant="outline" w="fit-content">Back to diary</Button>}
      <Title order={1}>Add headache</Title>
      <DiaryEntryForm initialTime={new Date().toISOString()} requestId={randomUUID()} canSave={canSave} />
    </Stack>
  );
}
