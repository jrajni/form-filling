import { Paper, Stack, Text, Title } from '@mantine/core';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getWorkspace } from '@/features/auth/access';
import { LoginForm } from '@/features/auth/login-form';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage() {
  const workspace = await getWorkspace();
  if (workspace) redirect(workspace);

  return (
    <Paper component="section" withBorder radius="lg" p={{ base: 'lg', sm: 'xl' }} maw={440} mx="auto">
      <Stack gap="lg">
        <Title order={1}>Sign in</Title>
        <LoginForm />
        <Text size="sm" c="dimmed">Need access or help with your password? Contact the study researcher.</Text>
      </Stack>
    </Paper>
  );
}
