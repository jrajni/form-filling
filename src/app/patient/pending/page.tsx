import { Alert, Button, Stack, Title } from '@mantine/core';
import type { Metadata } from 'next';
import { requireWorkspace } from '@/features/auth/access';
import { signOut } from '@/features/auth/actions';

export const metadata: Metadata = { title: 'Onboarding pending' };

export default async function PendingOnboardingPage() {
  await requireWorkspace('/patient/pending');

  return (
    <Stack gap="lg">
      <Title order={1}>Onboarding pending</Title>
      <Alert color="teal">
        Your account is ready. Contact your study researcher to complete digital consent and identity verification
        before accessing the patient workspace.
      </Alert>
      <form action={signOut}>
        <Button color="teal" variant="outline" type="submit">Sign out</Button>
      </form>
    </Stack>
  );
}
