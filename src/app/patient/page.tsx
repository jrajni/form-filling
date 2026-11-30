import { Button, Stack } from '@mantine/core';
import type { Metadata } from 'next';
import { requireWorkspace } from '@/features/auth/access';
import { signOut } from '@/features/auth/actions';
import { PatientWorkspace } from '@/features/patient/patient-workspace';

export const metadata: Metadata = { title: 'Patient workspace' };

export default async function PatientPage() {
  await requireWorkspace('/patient');

  return (
    <Stack gap="lg">
      <PatientWorkspace />
      <form action={signOut}>
        <Button color="teal" variant="outline" type="submit">Sign out</Button>
      </form>
    </Stack>
  );
}
